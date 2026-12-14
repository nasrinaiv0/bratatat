import {
  AdditiveBlending, CylinderGeometry, Float32BufferAttribute, Group, MathUtils,
  Mesh, MeshBasicMaterial, MeshStandardMaterial, Ray, Sphere, Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { drone } from '../characters/drones.js'
import { materials } from '../characters/parts.js'

// Bake the lobby Recon in metres. Keep the blades, eye flare and illumination
// independent of the chassis, without sharing disposable materials with the lobby.
function recon() {
  const source = drone('Recon Drone')
  source.position.set(0, 0, 0)
  source.rotation.set(0, 0, 0)
  source.scale.setScalar(.01)
  source.updateMatrixWorld()

  const body = new Group(), shell = [], lights = [], fans = new Map()
  body.name = 'Recon Drone'
  source.traverse(part => {
    if (part.geometry?.type === 'LatheGeometry') fans.set(part.parent, [])
  })
  source.traverse(part => {
    if (!part.isMesh) return
    const { material, geometry, matrixWorld } = part
    if (material.transparent) {
      const flare = new Mesh(geometry, material)
      flare.name = 'Eye'
      matrixWorld.decompose(flare.position, flare.quaternion, flare.scale)
      body.add(flare)
      return
    }
    geometry.deleteAttribute('uv')
    geometry.applyMatrix4(matrixWorld)
    const n = geometry.attributes.position.count
    if (!geometry.index) geometry.setIndex(Array.from({ length: n }, (_, i) => i))
    if (matrixWorld.determinant() < 0) geometry.index.array.reverse()

    // Each hub carries five spokes. Only their black inner blades spin.
    const fan = fans.get(part.parent.parent)
    if (fan && material === materials.black) {
      fan.push(geometry)
      return
    }
    const colors = new Float32BufferAttribute(new Float32Array(n * 3), 3)
    for (let i = 0; i < n; i++) material.color.toArray(colors.array, 3 * i)
    geometry.setAttribute('color', colors)
    const batch = material.emissive.getHex() ? lights : shell
    batch.push(geometry)
  })
  const hull = new Mesh(mergeGeometries(shell), new MeshStandardMaterial({
    vertexColors: true, metalness: .35, roughness: .42,
  }))
  hull.castShadow = hull.receiveShadow = true
  body.add(hull, new Mesh(mergeGeometries(lights), new MeshBasicMaterial({ vertexColors: true })))
  const finish = materials.black.clone()
  finish.map = finish.roughnessMap = null
  for (const [hub, blades] of fans) {
    const fan = new Mesh(mergeGeometries(blades), finish)
    fan.name = 'Fan'
    fan.position.setFromMatrixPosition(hub.matrixWorld)
    const { x, y, z } = fan.position
    fan.geometry.translate(-x, -y, -z)
    body.add(fan)
  }
  return body
}

const routes = [
  { x: -2, z: 1.8, rx: 2.7, rz: 2.1, speed: .58, deck: 0 },
  { x: 7, z: -6, rx: 2.6, rz: 3.7, speed: -.47, deck: .8 },
]
const up = new Vector3(0, 1, 0)
const range = 4, warning = 1.25, recovery = 14
const { damp, smoothstep } = MathUtils

function fly(unit, time, ground, target, dt) {
  const { body, route, fans, eye, dodge, friendly, disabled } = unit
  const { x, z, rx, rz, speed, deck } = route
  const angle = time * speed
  const bank = Math.sin(angle), sway = Math.cos(angle)
  const avoid = Math.sin(Math.PI * dodge)
  const p = body.position
  p.x = x + (rx + avoid) * bank
  p.z = z + (rz + avoid) * sway
  p.y = Math.max(deck, ground(p.x, p.z)) + 2.1 + .22 * Math.sin(3 * angle) + avoid * .8
  const awake = 1 - smoothstep(disabled, 0, .32)
  p.y -= (1 - awake) * .9
  body.visible = awake > 0
  body.scale.setScalar(awake)
  const distance = p.distanceTo(target)
  const delta = (distance < 8
    ? Math.atan2(target.x - p.x, target.z - p.z)
    : Math.atan2(rx * speed * sway, -rz * speed * bank)) - body.rotation.y
  const yaw = body.rotation.y + Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-6 * dt))
  const nod = friendly ? Math.sin(time * 9) * .29 : 0
  body.rotation.set(.13 + nod, yaw, -.18 * bank + avoid * .51, 'YXZ')
  for (const fan of fans) fan.rotation.y = Math.sign(fan.position.x) * time * 22
  eye.material.color.setHex(friendly ? 0x38fff1 : dodge ? 0xffffff : 0xff8b32)
  eye.scale.setScalar(.012 * (1 + 3 * unit.charge / warning + (friendly || dodge ? 1.5 : 0)))
  return distance
}

export function patrol(scene, ground) {
  const model = recon()
  const units = routes.map(route => {
    const body = model.clone()
    const eye = body.getObjectByName('Eye')
    eye.material = eye.material.clone()
    const fans = body.children.filter(part => part.name === 'Fan')
    scene.add(body)
    return { body, eye, fans, route }
  })

  // Both drones share a cooldown and a single brief ribbon of light.
  const flash = new Mesh(new CylinderGeometry(.018, .05, 1, 8), new MeshBasicMaterial({
    color: 0xffaa39, blending: AdditiveBlending, transparent: true, depthWrite: false,
  }))
  flash.name = 'Tag light'
  scene.add(flash)
  const target = new Vector3(), delta = new Vector3()
  let time, cooldown, glow
  function reset() {
    time = glow = 0
    cooldown = 3
    flash.visible = false
    target.set(0, 1.2, 9)
    for (const unit of units) {
      unit.disabled = unit.dodge = unit.friendly = unit.charge = unit.tags = 0
      unit.body.rotation.set(0, 0, 0)
      fly(unit, 0, ground, target, 0)
    }
  }
  reset()

  function update(dt, player, task, emoteName) {
    time += dt
    cooldown -= dt
    glow -= dt
    target.copy(player.position)
    target.y += (player.eyeHeight ?? 1.67) * .7
    let damage = 0
    for (const unit of units) {
      unit.disabled = Math.max(0, unit.disabled - dt)
      unit.dodge = Math.max(0, unit.dodge - dt)
      unit.friendly = Math.max(0, unit.friendly - dt)
      const distance = fly(unit, time, ground, target, dt)
      if (emoteName && distance < 8) unit.friendly = 2.5
      if (distance > range || task.done || player.swimming || unit.disabled ||
          unit.friendly || unit.dodge || cooldown > 0) {
        unit.charge = 0
        continue
      }
      unit.charge += dt
      if (unit.charge < warning) continue
      unit.charge = 0
      cooldown = 5
      damage = 8
      glow = .23
      const p = unit.body.position
      delta.subVectors(target, p)
      flash.position.lerpVectors(target, p, .5)
      flash.scale.y = delta.length()
      flash.quaternion.setFromUnitVectors(up, delta.normalize())
    }
    flash.visible = glow > 0
    flash.material.opacity = Math.max(0, glow / .23)
    return damage
  }

  const ray = new Ray(), sphere = new Sphere(), hit = new Vector3()
  function tag(origin, direction, maxDistance) {
    if (!direction.lengthSq()) return null
    ray.set(origin, direction).direction.normalize()
    let nearest, point
    for (const unit of units) {
      if (unit.disabled) continue
      const { position, quaternion } = unit.body
      // Match the fuselage and both fan housings, including the banking pose.
      for (let side = -1; side <= 1; side++) {
        sphere.radius = side ? .25 : .37
        sphere.center.set(side * .51, side ? .03 : 0, 0).applyQuaternion(quaternion).add(position)
        if (!ray.intersectSphere(sphere, hit)) continue
        const distance = hit.distanceTo(origin)
        if (distance > maxDistance) continue
        nearest = unit
        point = hit.clone()
        maxDistance = distance
      }
    }
    if (!nearest) return null
    nearest.charge = 0
    nearest.dodge = 1
    const down = ++nearest.tags === 2
    if (down) {
      nearest.tags = 0
      nearest.disabled = recovery
      nearest.body.visible = false
    }
    return { point, down }
  }

  return { update, tag, reset }
}
