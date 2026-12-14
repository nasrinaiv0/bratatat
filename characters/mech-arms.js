import { group, box, oval, tube, loft, panel } from './parts.js'

// Concentric, stepped joint covers facing along the local Z axis.
function hub(parent, x, y, z, radius) {
  for (const [color, scale, step] of [
    ['black', 1, 0], ['steel', 0.82, 0.7], ['armor', 0.7, 1.1],
    ['black', 0.49, 1.5], ['steel', 0.32, 1.8],
  ])
    tube(parent, color, [x,y,z-1], [x,y,z+step], radius * scale)
}

function shoulder(arm) {
  const pad = group(arm, [36, 150, 0])
  tube(pad, 'armor', [-15,0,0], [8,0,0], 9)
  oval(pad, 'black', [0,0,0], [25,24,25])
  panel(pad, 'black', [[-5,10],[5,18],[20,18],[29,4],[23,-4],[10,0]], 0, 24, 1)
  panel(pad, 'steel', [[0,14],[4,22],[17,21],[23,14],[18,11]], 0, 23, 0.7)
  panel(pad, 'armor', [[5,23],[15,23],[22,19],[31,3],[30,-2],[27,-2],[16,15],[5,18]], 0, 16, 0.7)
  const ridge = group(pad, [25,12,0], [0,0,0.51])
  box(ridge, 'steel', [0,0,0], [3,17,13], 0.7)
  for (const y of [-4,0,4])
    box(ridge, 'black', [1.6,y,0], [0.4,1.4,8])
  for (const sign of [-1,1]) {
    const face = group(pad)
    face.scale.z = sign
    hub(face, 0, 1, 12, 7.6)
    panel(face, 'armor', [[-6,10],[1,17],[15,16],[24,-3],[11,-9],[5,5]], 11.6, 6, 0.55)
    panel(face, 'steel', [[-4,11],[0,14],[14,14],[22,-2],[11,-6],[6,8]], 15, 2.6, 0.4)
    panel(face, 'red', [[3,13],[13,13],[20,-1],[12,-4],[8,6]], 16.5, 0.8, 0.15)
    panel(face, 'silver', [[5.5,10],[14,10],[15,8],[6.4,8]], 17, 0.35)
    panel(face, 'armor', [[8,16],[16,20],[24,13],[31,1],[28,-1],[17,13]], 10, 5, 0.45)
    for (const [x,y] of [[1,12],[11,11],[14,-1],[18,1],[17,16],[28,2]]) {
      const z = y > 14 || x > 22 ? 12.5 : x < 3 ? 16.3 : 17
      tube(face, 'black', [x,y,z-0.3], [x,y,z+0.3], 0.63, 0.63, 6)
    }
  }
}

function upperArm(arm) {
  const upper = group(arm, [37, 148, 0], [0.08,0,0.3])
  tube(upper, 'black', [0,-31,0], [0,0,0], 8, 10)
  for (const y of [-26,-23,-19,-8])
    tube(upper, 'armor', [0,y,0], [0,y+1,0], 9.4)
  tube(upper, 'armor', [-11,-31,0], [11,-31,0], 7.5)
  const outside = group(upper, [10,-31,0], [0,Math.PI/2,0])
  hub(outside, 0, 0, 1, 6)
  for (const s of [-1,1]) {
    const plate = group(upper)
    plate.scale.z = s
    panel(plate, 'steel', [[-6,-8],[8,-5],[9,-15],[4,-20],[-4,-19]], 6.2, 6, 0.6)
    panel(plate, 'armor', [[-4,-10],[6,-8],[5,-16],[-1,-18]], 9.3, 1, 0.3)
    tube(plate, 'silver', [-5,-29,6], [-5,-16,6], 1.5)
    tube(plate, 'armor', [7,-27,5], [7,-13,5], 2.8)
    for (const x of [-2,1,4])
      box(plate, 'black', [x,-13,10], [1,4,0.4])
  }
}

// A ribbed orange light visible through the gauntlet's armor.
function grille(part, z) {
  box(part, 'black', [0,-16,z], [6,13,2], 0.6)
  box(part, 'orange', [0,-16,z+1], [4,11,0.5])
  for (let i = -20; i <= -12; i += 2)
    box(part, 'armor', [0,i,z+1.4], [5,0.55,0.55])
}

function gauntlet(arm) {
  loft(arm, 'armor', [
    [-32,16,16], [-29,24,23], [-22,26,27], [-9,25,26], [-3,21,20],
  ])
  for (const y of [-32,-28,-5])
    tube(arm, 'black', [0,y,0], [0,y+2,0], y === -32 ? 10 : 12.6)
  for (const angle of [0,Math.PI/2,Math.PI,-Math.PI/2]) {
    const plate = group(arm, [0,0,0], [0,angle,0])
    panel(plate, 'steel', [
      [-6,-6],[-3,-2],[5,-4],[7,-20],[5,-28],[-4,-28],[-6,-24],
    ], 12, 4, 0.6)
    if (angle === Math.PI || angle < 0) {
      box(plate, 'armor', [0,-16,14], [9,18,2], 0.7)
      for (const y of [-20,-16,-12])
        box(plate, 'black', [0,y,15], [7,1.7,0.7])
    } else if (!angle) grille(plate, 14.4)
    for (const y of [-6,-26])
      tube(plate, 'black', [1,y,13.8], [1,y,14.6], 0.9, 0.9, 6)
    tube(plate, 'black', [8,-25,8], [8,-3,8], 3.1)
    tube(plate, 'steel', [8,-19,8], [8,-7,8], 3.3)
    tube(plate, 'silver', [8,-28,8], [8,-21,8], 2.4)
  }
  // The outboard light pod overhangs the wrist.
  const pod = group(arm, [16,0,-1])
  tube(pod, 'armor', [0,0,0], [0,-36,0], 4.6)
  for (const y of [-33,-29,-6,-3])
    tube(pod, 'black', [0,y,0], [0,y+2,0], 5.2)
  tube(pod, 'orange', [0,-36,0], [0,-36.4,0], 2.7)
  box(pod, 'steel', [0,-17,0], [10,20,11], 1.3)
  grille(group(pod, [0,-1,0], [0,Math.PI/2,0]), 5.5)
  box(pod, 'armor', [0,-17,5.5], [6,18,2], 0.5)
  box(pod, 'orange', [0,-17,6.5], [2,14,0.5])
  tube(pod, 'silver', [0,-33,-4], [0,-6,-4], 2.5)
}

function fist(arm) {
  const hand = group(arm, [0,-37,0], [0,0.48,-0.22])
  box(hand, 'black', [0,0,0], [12,13,16], 2)
  box(hand, 'steel', [5,-1,0], [4,10,15], 1)
  for (const z of [-6,-2,2,6]) {
    const finger = group(hand, [4,-6,z], [0,0,-0.06*z])
    box(finger, 'armor', [0,-2,0], [5,7,3.8], 0.6)
    box(finger, 'steel', [-2,-6,0], [8,4.6,3.8], 0.5, [0,0,0.36])
    box(finger, 'black', [-6,-6,0], [4,5,3.8], 0.7, [0,0,-0.38])
    tube(finger, 'black', [2,0,0], [3,0,0], 1.3)
  }
  box(hand, 'armor', [-7,0,6], [5,8,6], 1, [0,0,-0.57])
  box(hand, 'steel', [-9,-5,6], [4,6,5], 0.8, [0,0,0.24])
}

// A cluster of glowing energy cells for the left arcade prop.
function emitter(arm) {
  tube(arm, 'black', [0,-54,0], [0,-30,0], 6)
  for (let i = 0; i < 6; i++) {
    const cell = group(arm, [0,0,0], [0,i*Math.PI/3,0])
    for (const [color,y,end,r] of [
      ['armor',-28,-39,3.8], ['silver',-38,-44,3.2],
      ['steel',-43,-57,3], ['black',-41,-43,3.8],
      ['armor',-54,-58,3.5], ['black',-58,-59,3.1],
      ['orange',-59,-59.2,1.9], ['hot',-59.2,-59.4,1],
    ])
      tube(cell, color, [0,y,8], [0,end,8], r)
  }
}

export function mechArms() {
  const root = group()
  for (const s of [-1,1]) {
    const arm = group(root)
    arm.scale.x = s
    shoulder(arm)
    upperArm(arm)
    const forearm = group(arm, [46,118,-2.4], [s < 0 ? -0.64 : -0.37,0,0.22])
    gauntlet(forearm)
    if (s < 0) emitter(forearm)
    else fist(forearm)
  }
  return root
}
