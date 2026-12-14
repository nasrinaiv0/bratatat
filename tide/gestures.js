import { MathUtils, Quaternion, Vector3 } from 'three'

export const emotes = ['Wave', 'Salute', 'Point', 'Clap', 'Taunt', 'Victory', 'Dance', 'Laugh']
const { clamp, lerp } = MathUtils

// Return a wrist target relative to each shoulder. The same IK layer runs
// after locomotion, so signaling never stops the gait or changes foot contacts.
function gesture(name, hand, t, point) {
  const beat = Math.sin(t * 9)
  switch (name) {
    case 'Wave': return point.set(-.22 + .12 * beat, .28, .14)
    case 'Salute': return point.set(.084, .17, .165)
    case 'Point': return point.set(.02, .018, .438)
    case 'Clap': return point.set(-hand * (.132 + beat * .051), .006, .3)
    case 'Taunt': return point.set(hand * .25, .075 + beat * .069, .19)
    case 'Victory': return point.set(hand * .2, .31 + beat * .06, .08)
    case 'Dance': return point.set(hand * (.195 + .09 * Math.sin(t * 4)), hand * beat * .26, .135)
    case 'Laugh': return point.set(-hand * .137, -.17 + .035 * Math.sin(t * 19), .225)
    default: return point.set(0, -.4, .05)
  }
}

function arm(model, side) {
  const sign = side === 'R' ? -1 : 1
  const upper = model.getObjectByName('UpperArm' + side)
  const lower = model.getObjectByName('Forearm' + side)
  const wrist = model.getObjectByName('Hand' + side)
  const rest = wrist.quaternion.clone()
  const origin = new Vector3()
  const direction = new Vector3(), elbow = new Vector3(), local = new Quaternion()
  const target = new Vector3(), temp = new Quaternion()
  const segment = (bone, end) => {
    const offset = end.getWorldPosition(new Vector3()).sub(bone.getWorldPosition(new Vector3()))
    const length = offset.length()
    offset.normalize()
    const bind = bone.getWorldQuaternion(new Quaternion())
    return {
      length,
      orient(vector, weight) {
        // Absolute target in character space, regardless of bind roll or chest sway.
        bone.parent.getWorldQuaternion(local).invert().multiply(model.quaternion)
        temp.setFromUnitVectors(offset, vector).multiply(bind)
        bone.quaternion.slerp(local.multiply(temp), weight)
      },
    }
  }
  const shoulder = segment(upper, lower), forearm = segment(lower, wrist)
  const a = shoulder.length, b = forearm.length
  return (point, amount, name, phase) => {
    if (amount <= 0 || (sign > 0 && ['Wave','Point','Salute'].includes(name))) return
    model.worldToLocal(upper.getWorldPosition(origin))
    if (name) gesture(name,sign,phase,target).add(origin)
    else target.copy(point)
    direction.subVectors(target,origin)
    const reach = clamp(direction.length(), Math.abs(a-b)+.001, a+b-.001)
    direction.normalize()
    const along = (a*a + reach*reach - b*b) / (2 * reach)
    elbow.set(sign * .66, -.91, -.27)
    elbow.addScaledVector(direction,-elbow.dot(direction)).normalize()
      .multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along))).addScaledVector(direction,along)
    direction.multiplyScalar(reach).sub(elbow).normalize()
    shoulder.orient(elbow.normalize(), amount)
    forearm.orient(direction, amount)
    // Keep the glove oriented with the solved forearm instead of the old swing.
    wrist.quaternion.slerp(rest, amount)
  }
}

// Capture bone roll in the neutral GLB pose before the first locomotion tick.
export function handLayer(model) {
  model.updateMatrixWorld(true)
  const right = arm(model,'R'), left = arm(model,'L')
  const wrist = model.getObjectByName('HandR')
  const grip = new Vector3(), support = new Vector3(), forward = new Vector3()
  const chest = model.getObjectByName('Chest')
  return (prop, weight, aim, pitch, cycle, kick, name, phase, gestureWeight) => {
    if (gestureWeight > 0) {
      right(null, gestureWeight, name, phase)
      left(null, gestureWeight, name, phase)
    }
    prop.visible = weight > .015
    if (!prop.visible) return
    model.worldToLocal(chest.getWorldPosition(grip))
    const rise = Math.sin(cycle * Math.PI)
    const angle = lerp(1.05,.075,aim) + rise*.48
    const tilt = lerp(.23,clamp(pitch,-.4,.72),aim) - rise*.52 - kick*.15
    prop.rotation.set(tilt, angle, rise*.41, 'YXZ')
    forward.set(0,0,1).applyQuaternion(prop.quaternion)
    grip.x -= lerp(.156,.114,aim)
    grip.y += lerp(-.093,.09,aim) - rise*.08
    grip.z += lerp(.185,.115,aim) - kick*.045
    right(grip,weight)
    model.worldToLocal(wrist.getWorldPosition(prop.position))
    support.copy(prop.position).addScaledVector(forward,.292)
    support.x += .049
    support.y -= .035 + rise*.095
    support.z -= rise*.19
    left(support,weight)
  }
}
