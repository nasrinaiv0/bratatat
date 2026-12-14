import {
  Box3, BoxGeometry, Group, MathUtils, Mesh, MeshBasicMaterial, Ray, SphereGeometry, Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { blaster } from '../characters/arms.js'
import { materials } from '../characters/parts.js'
import { handLayer } from './gestures.js'
import { patrol } from './patrol.js'

// Convert the lobby prop from centimetres and batch by finish. Keep the
// disposable gameplay materials separate from the persistent roster viewer.
function makeProp(model) {
  const source = new Group(), prop = new Group(), parts = new Map()
  blaster(source)
  source.scale.setScalar(.0084)
  source.rotation.y = -Math.PI / 2
  source.updateMatrixWorld()
  source.traverse(o => {
    if (!o.isMesh) return
    const geometry = o.geometry
    geometry.deleteAttribute('uv')
    geometry.applyMatrix4(o.matrixWorld)
    if (!geometry.index) geometry.setIndex(Array.from({length: geometry.attributes.position.count}, (_,i) => i))
    if (o.matrixWorld.determinant() < 0) geometry.index.array.reverse()
    geometry.translate(0,.03,.093)
    const mat = o.material === materials.paint ? materials.red
      : o.material === materials.glow ? materials.cyan : o.material
    if (!parts.has(mat)) parts.set(mat, [])
    parts.get(mat).push(geometry)
  })
  for (const [mat, pieces] of parts) {
    const finish = mat.clone()
    finish.map = finish.roughnessMap = null
    const mesh = new Mesh(mergeGeometries(pieces), finish)
    mesh.castShadow = mesh.receiveShadow = true
    prop.add(mesh)
    for (const geometry of pieces) geometry.dispose()
  }
  prop.name = 'Pulse'
  prop.visible = false
  model.add(prop)
  return prop
}

// Trace the reticle against solid scenery, the actual height fields and the
// two patrols. The glowing tracer and splash follow the same resolved event.
function pulse(scene, camera, prop, coast, water, drones, cue) {
  const boxes = coast.boxes.map(b => new Box3(
    new Vector3(b.minX,b.minY,b.minZ), new Vector3(b.maxX,b.maxY,b.maxZ)))
  const ray = new Ray(), point = new Vector3(), origin = new Vector3()
  const light = new MeshBasicMaterial({ color: 0x88ffff, toneMapped: false })
  const line = new Mesh(new BoxGeometry(.019,.019,1),light)
  const glow = new Mesh(new SphereGeometry(.074,8,6),light)
  scene.add(line,glow)
  line.visible = glow.visible = false
  let ttl = 0
  return (dt, time, fire) => {
    ttl -= dt
    line.visible = glow.visible = ttl > 0
    if (!fire) return false
    prop.localToWorld(origin.set(0,.038,.55))
    camera.getWorldDirection(ray.direction)
    ray.origin.copy(camera.position)
    let distance = 52, splash = false
    for (const box of boxes) {
      if (ray.intersectBox(box,point)) distance = Math.min(distance, point.distanceTo(ray.origin))
    }
    for (let d = 0; d < distance; d += .13) {
      ray.at(d,point)
      const ground = coast.ground(point.x,point.z)
      const sea = water.height(point.x,point.z,time)
      if (point.y <= Math.max(ground,sea)) {
        splash = sea > ground
        distance = d
        break
      }
    }
    const hit = drones.tag(ray.origin,ray.direction,distance)
    if (hit) point.copy(hit.point)
    else ray.at(distance,point)
    if (!hit && splash) water.splash(point.x,point.z,.85)
    light.color.set(hit ? 0xffcc39 : 0x88ffff)
    line.scale.z = origin.distanceTo(point)
    line.position.lerpVectors(origin,point,.5)
    line.lookAt(point)
    glow.position.copy(point)
    line.visible = glow.visible = true
    ttl = .09
    cue(hit?.down ? 'boom' : 'shot',1)
    return !!hit
  }
}

const capacity = 12
const freeHands = new Set(['idle', 'walk', 'run', 'crouch', 'land', 'jump', 'fall'])
const decay = (amount, dt) => Math.max(0,amount - dt)
export function createArcade(scene, model, camera, coast, water, cue) {
  const animate = handLayer(model)
  const prop = makeProp(model)
  const drones = patrol(scene,coast.ground)
  const trace = pulse(scene,camera,prop,coast,water,drones,cue)
  let cooldown = 0, weight = 0, recoil = 0, aim = 0, phase = 0, remaining = 0
  let last = '', gesture = 0, recovery = 0
  const game = {
    health: 100, charge: capacity, reload: 0, equipped: false, visible: false,
    hurt: 0, hit: 0, emote: '', fired: 0, down: false,
    prepare(input,player) {
      if (input.equip) game.equipped = !game.equipped
      if (input.emote && player.state === 'idle') {
        game.emote = last = input.emote
        phase = 0
        remaining = 2.25
      }
      if (input.x || input.z || input.jump || input.interact || input.pulse || input.crouch ||
          input.prone || input.trigger || input.aim || input.equip || input.reload) remaining = 0
      if (game.down) {
        input.x = input.z = 0
        input.interact = input.pulse = input.jump = false
      }
      input.focus = input.aim && game.equipped && !game.down && freeHands.has(player.state)
      input.strafe = input.aim || (game.equipped && (input.trigger || cooldown > 0))
    },
    update(dt,time,player,task,input) {
      if (game.down && (recovery -= dt) <= 0) {
        player.reset()
        drones.reset()
        game.down = false
        game.health = 100
        game.charge = capacity
        game.equipped = false
      }
      remaining = decay(remaining,dt)
      if (!remaining) game.emote = ''
      phase += dt
      gesture = MathUtils.damp(gesture, +(remaining > 0), 15, dt)
      const damage = drones.update(dt,player,task,game.emote)
      game.hurt = decay(game.hurt,dt)
      if (damage && !game.down && !task.riding) {
        game.health = Math.max(0,game.health - damage)
        game.hurt = .33
        cue('boom')
        if (!game.health) {
          game.down = true
          recovery = 1.5
        }
      }
      const usable = !game.down && freeHands.has(player.state) && !input.interact && !input.pulse
      game.visible = game.equipped && usable && !remaining
      weight = MathUtils.damp(weight,+game.visible,17,dt)
      if (game.reload > 0) {
        game.reload = game.visible ? decay(game.reload,dt) : 0
        if (!game.reload && game.visible) game.charge = capacity
      } else if (game.visible && game.charge < capacity && input.reload) {
        game.reload = 1
        cue('reload')
      }
      aim = MathUtils.damp(aim,+(input.focus || input.trigger || cooldown > 0),15,dt)
      cooldown = decay(cooldown,dt)
      recoil = decay(recoil,dt*7)
      game.hit = decay(game.hit,dt)
      const fire = game.visible && weight > .8 && input.trigger && !cooldown && !game.reload && game.charge > 0
      if (fire) {
        game.charge--
        game.fired++
        cooldown = .22
        recoil = 1
      }
      animate(prop,weight,aim,input.pitch,game.reload,recoil,last,gesture < .01 ? 0 : phase,gesture)
      if (trace(dt,time,fire)) game.hit = .19
    },
  }
  return game
}
