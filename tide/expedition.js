import {
  BoxGeometry, Group, InstancedMesh, MathUtils, Matrix4, Mesh, MeshStandardMaterial,
  SphereGeometry, TorusGeometry, Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const { clamp, damp } = MathUtils
const horizontal = (p,q) => Math.hypot(p.x - q.x, p.z - q.z)
const material = (color, emissive = 0) => new MeshStandardMaterial({
  color, metalness: 0.34, roughness: 0.31, emissive, emissiveIntensity: 2.4,
})

// Batch the fixed pieces of each moving object by finish.
function build(parts) {
  const body = new Group(), byMaterial = new Map()
  for (const [finish, x, y, z, w, h, d, angle = 0] of parts) {
    const geometry = new RoundedBoxGeometry(w, h, d, 1, Math.min(0.08, w / 3, h / 3, d / 3))
    geometry.rotateX(angle)
    geometry.translate(x,y,z)
    if (!byMaterial.has(finish)) byMaterial.set(finish, [])
    byMaterial.get(finish).push(geometry)
  }
  for (const [finish, shapes] of byMaterial) {
    const mesh = new Mesh(mergeGeometries(shapes), finish)
    mesh.castShadow = mesh.receiveShadow = true
    body.add(mesh)
  }
  return body
}

function skimmer(scene, water, ground, boxes) {
  const dark = material(0x18252e), red = material(0xd12d39)
  const chrome = material(0x99a6a9), light = material(0x9aeeff, 0x33caff)
  const parts = [
    [dark,0,0,0,1.06,.46,2.34], [dark,0,.19,1.25,.86,.39,.8,-.31],
    [red,0,.39,.86,.74,.42,.86,-.24], [chrome,0,.24,-.03,.8,.12,1.53],
    [dark,0,.31,-.1,.68,.04,1.28], [dark,0,.87,.62,.22,.96,.17,-.34],
    [red,0,1.24,.55,.4,.18,.23], [dark,0,1.32,.48,.8,.07,.07],
  ]
  for (const s of [-1,1]) {
    parts.push([red,s*.51,.1,-.05,.24,.39,2.34], [dark,s*.51,-.02,1.25,.2,.28,.58,-.42],
      [chrome,s*.47,.32,.9,.18,.24,1.13,-.16], [light,s*.49,.16,-1.24,.18,.09,.1])
  }
  const body = build(parts)
  scene.add(body)
  const p = body.position, v = new Vector3(), deck = new Vector3()
  p.set(3.82, 0, -5.8)
  let yaw = Math.PI, wake = 0
  const exit = new Vector3(), start = new Vector3()
  let progress = 0, initialYaw = 0
  const craft = {
    p, mounted: false, transition: '',
    update(dt, time, player, input) {
      const moving = this.mounted && !this.transition && (input.x || input.z)
      if (moving) {
        const delta = Math.atan2(input.x, input.z) - yaw
        yaw += clamp(Math.atan2(Math.sin(delta),Math.cos(delta)), -dt * 3.4, dt * 3.4)
        const thrust = Math.max(0, Math.cos(delta)) * 14
        v.x += Math.sin(yaw) * thrust * dt
        v.z += Math.cos(yaw) * thrust * dt
      }
      // Hydrodynamic damping and buoyancy from the same waves as the sea.
      const drag = Math.exp(-dt * (moving ? 1.55 : 3.35))
      v.x *= drag
      v.z *= drag
      v.y += ((water.height(p.x,p.z,time) - p.y) * 70 - v.y * 10) * dt
      const x = p.x + dt * v.x, z = p.z + dt * v.z
      if (Math.abs(x) > 22.7 || z < -23.7 || ground(x,z) > -0.35 ||
        boxes.some(b => x > b.minX - 1.18 && x < b.maxX + 1.18 && z > b.minZ - 1.18 && z < b.maxZ + 1.18)) {
        v.x *= -0.3
        v.z *= -0.3
      }
      p.addScaledVector(v, dt)
      const pitch = clamp(water.height(p.x,p.z - 1,time) - p.y, -0.12, 0.12)
      body.rotation.set(pitch - v.length() * 0.009, yaw, pitch * 0.33, 'YXZ')
      if (this.mounted) {
        deck.set(0,.33,0).applyQuaternion(body.quaternion).add(p)
        if (this.transition) {
          // Transfer weight over the gunwale, then settle on the moving deck.
          const leaving = this.transition === 'dismount'
          progress = Math.min(1,progress + dt / .58)
          const t = MathUtils.smoothstep(progress,0,1)
          deck.lerpVectors(start,leaving ? exit : deck,t)
          deck.y += Math.sin(t * Math.PI) * .28
          const spin = Math.atan2(Math.sin(yaw-initialYaw),Math.cos(yaw-initialYaw))
          player.ride(deck,initialYaw + t * spin,dt,this.transition,t)
          if (progress === 1) {
            if (leaving) {
              player.reset(exit.x,exit.z,yaw)
              water.splash(exit.x,exit.z,1.1)
              this.mounted = false
            } else player.state = 'ride'
            this.transition = ''
          }
        } else player.ride(deck,yaw,dt)
        if (time >= wake && v.lengthSq() > 1) {
          water.splash(p.x - Math.sin(yaw),p.z - Math.cos(yaw),1.2)
          wake = time + 0.14
        }
      }
    },
    toggle(player) {
      if (this.transition) return
      if (this.mounted) {
        // Never unload the passenger inside a pier support or a beach rock.
        const safe = [1,-1].some(sign => {
          const x = p.x + sign * Math.cos(yaw), z = p.z - sign * Math.sin(yaw)
          if (boxes.some(b => x > b.minX-.28 && x < b.maxX+.28 &&
              z > b.minZ-.28 && z < b.maxZ+.28)) return false
          const floor = ground(x,z)
          exit.set(x,floor < -1.25 ? -1.12 : floor,z)
          return true
        })
        if (!safe) return
      }
      start.copy(player.position)
      initialYaw = player.yaw
      progress = 0
      this.transition = this.mounted ? 'dismount' : 'mount'
      this.mounted = true
    },
  }
  return craft
}

export function expedition(scene, water, coast, cue) {
  const { ground, boxes } = coast
  const craft = skimmer(scene, water, ground, boxes)
  const blue = material(0x32eeff, 0x00dcff), black = material(0x1a2028)
  const amber = material(0xffae12), bright = material(0xffe677, 0xff8116)
  const waypoints = [
    ['Shore relay', 0, ground(0, 3.2), 3.2],
    ['Pier relay', 7, 0.8, -9.7],
    ['Submerged relay', -6, -3.12, -10.5],
  ]
  const stations = waypoints.map(([name,x,y,z]) => {
    const stand = build([
      [black,0,.11,0,.5,.23,.5], [amber,0,.26,0,.28,.12,.28],
      [black,0,.53,0,.13,.57,.13], [blue,0,.78,0,.2,.09,.2],
    ])
    const ring = new Mesh(new TorusGeometry(.215,.025,6,32), bright)
    ring.position.y = 1.2
    stand.add(ring)
    stand.position.set(x,y,z)
    scene.add(stand)
    return { name, ring, p: stand.position }
  })

  // Floating salvage responds to wakes, body contact and survey pulses.
  const container = build([
    [amber,0,0,0,.66,.58,.66], [black,0,0,0,.7,.22,.7],
    [black,.22,0,0,.08,.62,.72], [black,-.22,0,0,.08,.62,.72],
  ])
  const floats = [[-4,-3],[-2,-8],[10,-9],[1,-13]].map(([x,z],i) => {
    const mesh = i ? container.clone() : container
    scene.add(mesh)
    mesh.position.set(x,0,z)
    return { mesh, velocity: new Vector3() }
  })
  const debris = new InstancedMesh(new BoxGeometry(.19,.15,.17), amber, 24)
  debris.count = 0
  debris.frustumCulled = false
  scene.add(debris)
  const fragments = [], matrix = new Matrix4()
  function breakApart(obj) {
    obj.mesh.visible = false
    const p = obj.mesh.position
    water.splash(p.x, p.z, 1.5)
    cue('combo', 1)
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05
      fragments.push({ p: p.clone(), v: new Vector3(Math.sin(a)*2,3 + i*.44,Math.cos(a)*2), life: 1.9 })
    }
  }
  const sphere = new Mesh(new SphereGeometry(.082, 12, 8), blue)
  scene.add(sphere)
  sphere.visible = false
  const speed = new Vector3()
  let scanDeadline = 0
  function survey(player, input, dt, time) {
    const p = sphere.position
    if (input.pulse && time >= scanDeadline) {
      p.copy(player.position)
      p.y += player.eyeHeight * .8
      speed.set(10*Math.sin(input.yaw),2 - input.pitch * 6,10*Math.cos(input.yaw))
      sphere.visible = true
      scanDeadline = time + 0.75
      cue('tap')
    }
    if (!sphere.visible) return
    p.addScaledVector(speed,dt)
    speed.y -= 12 * dt
    for (const cargo of floats) {
      if (cargo.mesh.visible && p.distanceToSquared(cargo.mesh.position) < .43) {
        breakApart(cargo)
        sphere.visible = false
        return
      }
    }
    if (p.y < ground(p.x,p.z)) sphere.visible = false
    else if (p.y < water.height(p.x,p.z,time)) {
      sphere.visible = false
      water.splash(p.x,p.z,1.6)
    }
  }

  const task = {
    index: 0, prompt: '', riding: false, done: false,
    get destination() { return stations[this.index] },
    update(dt,time,player,input) {
      const site = this.destination
      if (!site) return
      const p = player.position
      const atSite = horizontal(site.p,p) < 1.8 && Math.abs(p.y - site.p.y) < 1.5
      const canRide = horizontal(p,craft.p) < 1.82 && !atSite && Math.abs(p.y - craft.p.y) < 1.8
      this.prompt = craft.transition ? '' : craft.mounted ? 'Dismount' : atSite ? 'Link relay' : canRide ? 'Ride skimmer' : ''
      if (input.interact) {
        if (craft.mounted || canRide) craft.toggle(player)
        else if (atSite) {
          site.ring.material = blue
          cue('combo', this.index + 1)
          this.done = ++this.index === stations.length
        }
      }
      this.riding = craft.mounted
      if (!this.riding) player.update(dt,input)
      craft.update(dt,time,player,input)
      survey(player,input,dt,time)
      for (const { ring } of stations) ring.rotation.y += dt * 1.5
      for (const obj of floats) {
        const { mesh, velocity } = obj
        if (!mesh.visible) continue
        const q = mesh.position
        velocity.y += ((water.height(q.x,q.z,time) - q.y) * 48 - velocity.y * 9) * dt
        const other = craft.mounted ? craft.p : p
        if (horizontal(q,other) < (craft.mounted ? 1.05 : .71) && Math.abs(q.y-other.y) < 1.5) {
          if (craft.mounted && player.velocity.length() > 3) {
            breakApart(obj)
            continue
          }
          velocity.x += (q.x-other.x)*dt*21
          velocity.z += (q.z-other.z)*dt*21
        }
        velocity.x *= 1 - dt * 1.7
        velocity.z *= 1 - dt * 1.7
        q.addScaledVector(velocity,dt)
        mesh.rotation.z = Math.sin(q.z + time * 1.73) * .14
        mesh.rotation.x = Math.sin(q.x + time * 1.96) * .09
      }
      for (let i = fragments.length - 1; i >= 0; i--) {
        const f = fragments[i]
        if ((f.life -= dt) <= 0) {
          fragments.splice(i,1)
          continue
        }
        f.v.y -= dt * 9.81
        f.p.addScaledVector(f.v,dt)
        matrix.makeRotationX(f.life * 9).setPosition(f.p)
        debris.setMatrixAt(i,matrix)
      }
      debris.count = fragments.length
      if (debris.count) debris.instanceMatrix.needsUpdate = true
    },
  }
  return task
}
