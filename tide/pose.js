import { Euler, MathUtils, Quaternion, Vector3 } from 'three'

const { clamp, damp, lerp } = MathUtils
const up = new Vector3(0, 1, 0)
const tau = 2 * Math.PI
const smooth = t => MathUtils.smoothstep(t, 0, 1)

// Cache the imported bind pose once. Animator rotations are absolute changes
// in character space, independent of Blender's bone roll and armature axes.
function bind(model, name) {
  const bone = model.getObjectByName(name)
  if (!bone) throw new Error('Missing Volt joint ' + name)
  const bindRotation = bone.getWorldQuaternion(new Quaternion())
  const parentInverse = bone.parent.getWorldQuaternion(new Quaternion()).invert()
  const delta = new Quaternion(), inverse = new Quaternion(), euler = new Euler()
  return {
    position: bone.getWorldPosition(new Vector3()),
    delta, inverse,
    apply(parent) {
      inverse.copy(delta).invert()
      bone.quaternion.copy(parentInverse)
      if (parent) bone.quaternion.multiply(parent.inverse)
      bone.quaternion.multiply(delta).multiply(bindRotation)
    },
    rotate(x, y = 0, z = 0) {
      delta.setFromEuler(euler.set(x, y, z, 'YXZ'))
      return this
    },
  }
}

// Two-link analytic IK. Project the knee pole onto the plane perpendicular
// to the hip-ankle axis. Solve the knee position by the law of cosines.
function legSolver(model, side, hips) {
  const thigh = bind(model, 'Thigh' + side)
  const shin = bind(model, 'Shin' + side)
  const foot = bind(model, 'Foot' + side)
  const offset = thigh.position.clone().sub(hips.position)
  const upper = shin.position.clone().sub(thigh.position)
  const lower = foot.position.clone().sub(shin.position)
  const a = upper.length(), b = lower.length()
  const axis = new Vector3(), knee = new Vector3(), root = new Vector3()
  upper.normalize()
  lower.normalize()
  return (pelvis, target, normal, tilt, flare) => {
    root.copy(offset).applyQuaternion(hips.delta).add(pelvis)
    axis.subVectors(target, root)
    const length = clamp(axis.length(), Math.abs(a - b) + 0.001, a + b - 0.001)
    axis.normalize()
    const along = (a * a + length * length - b * b) / (2 * length)
    const spread = 0.13 + flare
    knee.set(side === 'L' ? spread : -spread, Math.sin(-tilt), Math.cos(tilt))
    knee.addScaledVector(axis, -knee.dot(axis)).normalize()
      .multiplyScalar(Math.sqrt(Math.max(0, a * a - along * along)))
      .addScaledVector(axis, along)
    axis.multiplyScalar(length).sub(knee).normalize()
    thigh.delta.setFromUnitVectors(upper, knee.normalize())
    shin.delta.setFromUnitVectors(lower, axis)
    foot.delta.setFromUnitVectors(up, normal)
    thigh.apply(hips)
    shin.apply(thigh)
    foot.apply(shin)
  }
}

function skeleton(model) {
  model.updateMatrixWorld()
  const hips = bind(model, 'Hips'), spine = bind(model, 'Spine'), chest = bind(model, 'Chest')
  const neck = bind(model, 'Neck'), head = bind(model, 'Head')
  const root = model.getObjectByName('Hips')
  const toParent = root.parent.matrixWorld.clone().invert()
  const limbs = ['L', 'R'].map(side => ({
    leg: legSolver(model, side, hips),
    arm: bind(model, 'UpperArm' + side),
    elbow: bind(model, 'Forearm' + side),
    hand: bind(model, 'Hand' + side),
  }))
  const stroke = new Quaternion(), euler = new Euler(), proneEuler = new Euler(0, 0, 0, 'YXZ')
  return (pelvis, feet, time, swing, gait, run, low, slide, air, swim, reach, wetPhase, ride, gesture, crawl) => {
    const { weight, slope, pull } = crawl
    const twist = 0.13 * swing + 0.095 * pull * weight
    const breathe = Math.sin(time * 2.55)
    const lean = 0.23 * ride + 0.08 * gait + 0.16 * run + 0.34 * low - 0.38 * slide + 0.44 * reach
    const trunk = lerp(lerp(lean, 1.23, swim), 1.43 - slope, weight)
    root.position.copy(pelvis).applyMatrix4(toParent)
    hips.rotate(lerp(0.44 * lean + swim * 1.27, 1.43 - slope, weight), -twist, -pelvis.x * 1.4).apply()
    spine.rotate(trunk * (0.8 + 0.2 * weight) + 0.009 * breathe, 0.32 * twist).apply(hips)
    chest.rotate(trunk + 0.017 * breathe, twist, pelvis.x * 0.87).apply(spine)
    neck.rotate(trunk * 0.57, twist * 0.35).apply(chest)
    head.rotate(trunk * 0.24 + 0.013 * breathe).apply(neck)

    for (let i = 0; i < limbs.length; i++) {
      const { leg, arm, elbow, hand } = limbs[i]
      const sign = i ? -1 : 1
      const { target, normal } = feet[i]
      const push = sign * pull
      leg(pelvis, target, normal, lerp(swim * 1.25, 1.25, weight), weight * (2.52 - 1.2 * push))
      const pitch = sign * swing * (0.5 + 0.38 * run) + 0.04 * breathe +
        0.12 * low - 1.48 * reach + air * (0.23 - sign * 0.45) + sign * slide * 0.6
      const spread = sign * (0.06 + 0.12 * run + 0.52 * air + 0.27 * slide)
      const bend = 0.23 + gait * 0.35 + run * 0.78 + 0.44 * low + 0.43 * air + 0.3 * reach
      arm.rotate(pitch, 0, spread)
      elbow.rotate(pitch - bend, -sign * 0.14, spread)
      hand.rotate(pitch - 0.87 * bend, -sign * 0.18, spread)
      if (ride) {
        arm.rotate(-0.62)
        elbow.rotate(-1.20)
        hand.rotate(-1.36)
      } else if (i && gesture > 0) {
        // Reach with the right hand without resetting the leg phase.
        arm.delta.slerp(stroke.setFromEuler(euler.set(-1.24, 0, 0.18)), gesture)
        elbow.delta.slerp(stroke.setFromEuler(euler.set(-1.67, 0.35, 0)), gesture)
        hand.delta.slerp(stroke.setFromEuler(euler.set(-1.55, 0.27, 0)), gesture)
      }
      if (swim > 0.001) {
        // Breaststroke recovery and pull. Avoid wrapping through the shoulder
        // when blending into or out of the swimming pose.
        const pull = 0.5 - 0.5 * Math.cos(wetPhase)
        const sweep = sign * (0.15 + 0.81 * pull)
        stroke.setFromEuler(euler.set(-1.43 + 2.6 * pull, sweep * -0.43, sweep))
        arm.delta.slerp(stroke, swim)
        stroke.setFromEuler(euler.set(-1.5 + 2 * pull, sweep * 0.94, sweep * 0.5))
        elbow.delta.slerp(stroke, swim)
        hand.delta.slerp(stroke, swim)
      }
      if (weight) {
        // One forearm reaches out as the opposite bent knee drives forward.
        const yaw = -sign * (0.80 - 0.36 * push)
        stroke.setFromEuler(proneEuler.set(-0.74 - 0.23 * push - slope, 0, sign * 0.34))
        arm.delta.slerp(stroke, weight)
        stroke.setFromEuler(proneEuler.set(-1.43 - slope + .08 * push, yaw, -sign * 0.18))
        elbow.delta.slerp(stroke, weight)
        stroke.setFromEuler(proneEuler.set(-1.51 - slope, yaw * 0.31, 0))
        hand.delta.slerp(stroke, weight)
      }
      arm.apply(chest)
      elbow.apply(arm)
      hand.apply(elbow)
    }
  }
}

// Walking is clocked by distance, not animation time. A planted foot retains
// its world coordinates until toe-off. The other foot travels to a predicted
// contact, sampling the ground and adapting the pelvis to the available reach.
export function createPose(model, player, support, stepHeight) {
  const apply = model && skeleton(model)
  const p = player.position, v = player.velocity
  const pelvis = new Vector3()
  const feet = player.feet.map((world, i) => ({
    sign: i ? -1 : 1, world, plant: new Vector3(), target: new Vector3(),
    normal: new Vector3(), stance: false,
  }))
  const crawl = { weight: 0, slope: 0, pull: 0 }
  let lowering, crawlPhase, phase, gait, air, low, slide, swim, wetPhase, yaw, reach, action
  return (dt, time, landing, progress, reset = false, pulse = false) => {
    if (reset) {
      lowering = crawlPhase = phase = gait = air = low = slide = wetPhase = reach = action = 0
      swim = +player.swimming
      for (const foot of feet) foot.stance = false
      yaw = player.yaw
    }
    const state = player.state
    const transferring = state === 'mount' || state === 'dismount'
    const ride = state === 'ride' || transferring
    const fold = transferring ? Math.sin(Math.PI*progress) : 0
    action = pulse ? 0.5 : Math.max(0, action - dt)
    const gesture = smooth((0.5 - action) / 0.14) * smooth(action / 0.25)
    const traversing = state === 'vault' || state === 'climb'
    const speed = Math.hypot(v.x, v.z)
    const deltaYaw = player.yaw - yaw
    yaw = player.yaw
    const sin = Math.sin(yaw), cos = Math.cos(yaw)
    const turning = Math.min(1, Math.abs(deltaYaw) * 5)
    const prone = state === 'prone' || state === 'crawl'
    const step = player.grounded && !prone && state !== 'slide' ? speed : 0
    // Ease through kneeling. Clock the alternating crawl by ground travel
    // so a collision stops the stroke and an analog stick shortens it.
    lowering = clamp(lowering + dt * (prone ? 1.9 : player.grounded ? -2.4 : -7), 0, 1)
    const weight = crawl.weight = smooth(lowering)
    if (weight) {
      const front = support(p.x + sin * .64, p.z + cos * .64, p.y + stepHeight)
      const rear = support(p.x - sin * .64, p.z - cos * .64, p.y + stepHeight)
      crawl.slope = clamp(Math.atan2(front - rear, 1.28), -.35, .35)
      if (prone) crawlPhase = (crawlPhase + speed * dt / .98) % 1
      crawl.pull = damp(crawl.pull, prone ? Math.sin(crawlPhase * tau) * Math.min(1, speed / .75) : 0, 17, dt)
    } else crawl.slope = crawl.pull = 0
    const stride = 1.04 + 0.38 * step
    const lateral = Math.abs(v.x * cos - v.z * sin) / Math.max(1.5, speed)
    const stance = clamp(0.7 / stride, 0.21, 0.61) * (1 - 0.57 * lateral)
    phase = (phase + step * dt / stride + turning * dt * 1.45) % 1
    wetPhase += dt * (4.7 + 1.15 * speed)
    gait = damp(gait, Math.min(1, step / 1.45), 16, dt)
    swim = damp(swim, +player.swimming, 7, dt)
    air = damp(air, +(!player.grounded && !player.swimming && !traversing && !ride), 14, dt)
    low = damp(low, +(state === 'crouch'), 12, dt)
    slide = damp(slide, +(state === 'slide'), 14, dt)
    reach = damp(reach, traversing ? Math.sin(Math.PI * progress) : 0, 23, dt)
    const run = smooth((step - 1.65) / 4.4)
    const compression = 0.16 * Math.sin(Math.PI * landing / 0.19)
    const swing = gait * Math.cos((phase - stance / 2 + 0.25) * tau)
    const lift = gait * Math.cos((phase - stance / 2) * 2 * tau)
    const sway = 0.026 * gait * Math.cos((phase - stance / 2) * tau)
    const base = 0.991 + Math.sin(2.55 * time) * 0.004 + lift * 0.032 - 0.064 * gait
    pelvis.set(sway, base - 0.32 * low - 0.65 * slide - compression - 0.24 * reach, -0.11 * low)
    pelvis.y = ride ? 0.86 + 0.012 * Math.sin(time * 4) - fold * .22 : lerp(pelvis.y, 0.91, swim)

    if (weight) {
      pelvis.x = lerp(pelvis.x, 0.023 * crawl.pull, weight)
      pelvis.y = lerp(pelvis.y, 0.166 + Math.sin(time * 2.6) * .005, weight)
      pelvis.z -= 0.12 * Math.sin(weight * Math.PI)
    }

    for (let i = 0; i < 2; i++) {
      const foot = feet[i]
      const { world, plant, target, normal, sign } = foot
      const cycle = (phase + i * 0.5) % 1
      if (ride) {
        target.set(sign * .16, .132 + fold * (.14 + sign * .08), sign * (.085 + fold*.13))
        normal.copy(up)
        world.set(p.x + target.x * cos + target.z * sin, p.y,
          p.z - target.x * sin + target.z * cos)
        continue
      }
      const side = sign * (0.125 + low * 0.035 + 0.09 * lateral)
      const x = p.x + cos * side, z = p.z - sin * side
      const contact = cycle < stance && step > 0.1
      const u = clamp((cycle - stance) / (1 - stance), 0, 1)
      const distance = gait * stride / Math.max(speed, 0.1)
      let height = (0.115 + 0.22 * run) * gait * Math.sin(u * Math.PI)
      if (contact) {
        if (!foot.stance) {
          const lead = distance * (stance * 0.5 - cycle)
          plant.set(x + v.x * lead, 0, z + v.z * lead)
        }
        world.copy(plant)
      } else if (step > 0.1) {
        const lead = distance * (1 - cycle + 0.5 * stance)
        world.set(x + v.x * lead, 0, z + v.z * lead).lerp(plant, 1 - smooth(u))
      } else {
        const settle = reset ? 0 : Math.exp(-dt * 13)
        world.set(lerp(x, world.x, settle), 0, lerp(z, world.z, settle))
        plant.copy(world)
        height = turning * 0.045 * Math.max(0, sign * Math.sin(phase * tau))
      }
      foot.stance = contact

      const dx = world.x - p.x, dz = world.z - p.z
      const ceiling = p.y + stepHeight
      const y = support(world.x, world.z, ceiling)
      const sx = (y - support(world.x + 0.08, world.z, ceiling)) / 0.08
      const sz = (y - support(world.x, world.z + 0.08, ceiling)) / 0.08
      normal.set(clamp(sx * cos - sz * sin, -0.45, 0.45), 1,
        clamp(sx * sin + sz * cos, -0.45, 0.45)).normalize()
      // Stagger lateral stance so the armored boots never cross each other.
      const span = sign * clamp(sign * (dx * cos - dz * sin), 0.075, Math.abs(side) + 0.24)
      target.set(span,
        0.132 + clamp(y - p.y, -0.16, 0.21) + height, clamp(dx * sin + dz * cos, -0.4, 0.44))
      // A soft knee at full extension avoids snapping through the straight pose.
      if (player.grounded && slide < 0.01) {
        const rx = target.x - (sign * 0.09 + pelvis.x), rz = target.z - pelvis.z
        pelvis.y = Math.min(pelvis.y, target.y + Math.sqrt(Math.max(0, 0.865 ** 2 - rx * rx - rz * rz)))
      }
      const raised = Math.max(air, reach)
      target.y = lerp(target.y, 0.19 + (i ? 0.04 : 0.23), raised)
      target.z = lerp(target.z, i ? -0.32 : 0.32, raised)
      target.z = lerp(target.z, i ? 0.43 : 0.77, slide)
      target.y = lerp(target.y, 0.15, slide)
      target.y = lerp(target.y, 0.69 + sign * 0.13 * Math.sin(wetPhase * 2), swim)
      target.z = lerp(target.z, -0.77, swim)
      if (weight) {
        const draw = Math.max(0, -sign * crawl.pull)
        const back = .84 - .164 * draw
        target.x = lerp(target.x, sign * (.145 + .13 * draw), weight)
        target.y = lerp(target.y, .15 - Math.sin(crawl.slope) * back, weight) + .105 * Math.sin(Math.PI * weight)
        target.z = lerp(target.z, -Math.cos(crawl.slope) * back, weight)
      }
      // Toe-off rolls the boot after its stance, then the heel leads back in.
      const roll = Math.sin(u * tau)
      const tilt = (1.92 - crawl.slope) * weight + 0.41 * raised + 1.16 * swim - 0.6 * slide +
        gait * roll * (roll > 0 ? 0.22 + 0.63 * run : 0.13)
      normal.lerp(up, Math.max(raised, swim, slide, weight)).normalize()
      normal.z += Math.sin(tilt)
      normal.y *= Math.cos(tilt)
      normal.normalize()
      world.set(p.x + target.x * cos + target.z * sin, p.y + target.y - 0.132,
        p.z - target.x * sin + target.z * cos)
    }

    player.eyeHeight = pelvis.y + lerp(lerp(0.68, 0.32, swim), 0.22 + .59 * Math.sin(crawl.slope), weight)
    if (model) {
      model.position.copy(p)
      model.rotation.y = yaw
      apply(pelvis, feet, time, swing, gait, run, low, slide, air, swim, reach, wetPhase, ride, gesture, crawl)
    }
  }
}
