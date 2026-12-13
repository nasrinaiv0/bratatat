import { box, group, loft, materials, oval, panel, tube } from './parts.js'
import { arms } from './arms.js'

// The androids share a segmented chassis. The elite shell has swept fins,
// a tapered waist, longer limbs and tall split heels.
function mask(head, elite, light) {
  loft(head, 'black', [
    [152, 8, 10, 5], [156, 14, 17, 2], [166, 20, 22, 0.5],
    [171, 19, 21], [175, 14, 18], [177, 9, 10],
  ])
  loft(head, 'steel', [
    [166, 21, 24], [171, 21, 23], [176, 14, 18], [178, 7, 10],
  ])
  panel(head, 'armor', [[-6,176],[6,176],[3,166],[0,162],[-3,166]], 10, 3, 0.3)
  panel(head, elite ? 'violet' : 'steel', [[-4,176],[4,176],[0,164]], 11.5, 1)
  panel(head, 'steel', [[-4,160],[0,163],[4,160],[1,152],[-1,152]], 11, 2)
  if (elite) panel(head, light, [[-1,171],[0,177],[1,171],[0,166]], 12.2, 0.6)
  else for (const y of [155,157,159]) box(head, 'black', [0,y,12], [4,1,1])
  for (const sign of [-1, 1]) {
    const half = group(head)
    half.scale.x = sign
    const lens = group(half, [0,162,12.1], [0,0.42,0])
    panel(lens, 'black', [[0,-3],[0,1],[10,7],[10,2]], 0, 1.5)
    panel(lens, light, [[0,-2],[0,0],[10,elite ? 6 : 3],[9,1]], 0.8, 0.7)
    panel(lens, 'steel', [[2,-3],[10,1],[9,-4],[2,-9]], -1, 2)
    if (elite) {
      panel(lens, 'silver', [[5,4],[13,16],[10,5],[8,1]], 0.2, 2, 0.15)
      panel(lens, light, [[2,-3],[8,0],[3,-5]], 0.1, 0.3)
    }
    tube(half, 'armor', [7,164,0], [11,164,0], 5)
    tube(half, light, [11,164,0], [11.4,164,0], 3.3)
    tube(half, 'black', [11.4,164,0], [12,164,0], 2.6)
    panel(half, 'armor', [[1,156],[8,160],[7,170],[2,173]], -9, 3, 0.4)
    box(half, light, [3,163,-11], [5,1,1])
  }
}

function frame(root, elite, light) {
  const trim = elite ? 'silver' : 'steel'
  const waist = elite ? 18 : 28
  loft(root, 'black', [
    [88,10,12], [96,33,20], [103,30,20], [113,waist,16],
    [131,35,24], [140,39,23], [147,22,18], [151,14,12], [160,12,13],
  ])
  loft(root, 'steel', [[143,24,21],[147,19,19],[149,17,18]])
  loft(root, 'armor', [[147,20,18],[150,17,16],[152,17,16]])
  for (let i = 0; i < 5; i++) {
    const y = 109 + i * 4, w = waist + i * 1.4
    loft(root, 'armor', [[y-2,w,18],[y+1,w+2,20],[y+2,w+1,20]])
  }
  for (const sign of [-1, 1]) {
    const side = group(root)
    side.scale.x = sign
    const plate = group(side, [0,134,14], [0,0.32,0])
    panel(plate, 'armor', [[0,1],[16,10],[22,5],[18,-7],[5,-11]], -3, 9, 0.6)
    panel(plate, trim, [[0,2],[14,10],[21,5],[17,-3],[5,-7]], 1, 4, 0.5)
    panel(plate, light, [[0,2],[11,8],[7,3],[0,-3]], 3.1, 0.4)
    panel(plate, 'armor', [[2,-2],[5,-6],[15,-3],[10,-3]], 3.1, 0.5)
    panel(plate, 'steel', [[2,4],[12,10],[10,12],[3,10]], -1, 4)
    for (const x of [13,16]) tube(plate, 'black', [x,1,3], [x,1,3.5], 0.44)
    box(plate, 'black', [14,5,3], [6,1,1], 0, [0,0,-0.45])
    for (let i = 0; i < 4; i++) {
      const y = 109 + i * 6
      panel(side, 'steel', [[1,y-4],[11+i,y+2],[12+i,y+6],[1,y]], 7, 4, 0.25)
      box(side, 'armor', [7,y+3,-9], [9,5,5], 0.6, [0,0,0.35])
    }
    const pack = group(side, [10,135,-10], [0,0,-0.3])
    box(pack, 'armor', [0,0,0], [12,25,9], 1.5)
    box(pack, 'steel', [0,1,-5], [9,21,4], 1)
    box(pack, light, [0,3,-7], [2,11,1])
    for (const y of [2,5,8]) box(pack, 'black', [0,-y,-7], [6,1,1])
    box(side, 'steel', [6,100,-9], [10,8,3], 0.65, [0,0,0.3])
    box(side, 'armor', [6,100,-10], [6,4,3], 0.45, [0,0,0.3])
    if (elite) {
      panel(side, 'steel', [[0,89],[4,93],[17,104],[14,112],[0,101]], 8, 5, 0.35)
      panel(side, 'violet', [[0,94],[15,109],[8,105],[0,101]], 11, 1)
    } else {
      box(side, 'black', [9,100,0], [20,8,23], 1.3)
      for (const x of [4,12,20]) {
        box(side, 'armor', [x,101,7], [7,12,10], 0.7)
        box(side, 'steel', [x,104,12], [6,5,1], 0.4)
      }
      box(side, 'black', [19,89,1], [6,15,12], 0.8)
    }
  }
  panel(root, light, [[-3,132],[3,132],[0,123]], 14.7, 1)
  panel(root, light, [[-2,123],[2,123],[0,105]], 10.6, 1)
  for (let y = 116; y <= 142; y += 5) box(root, 'steel', [0,y,-12], [6,4,5], 0.6)
}

function leg(side, elite, light, front) {
  const knee = group(side, [15,50,front ? 6 : -1], [0,front ? 0.1 : 0.42,0])
  const upper = group(knee, [0,0,0], [front ? -0.14 : 0.08,0,0.13])
  loft(upper, 'armor', [
    [0,10,10],[12,14,15],[28,19,20],[39,18,20],[46,13,13],
  ])
  const thigh = group(upper, [0,24,-8], [0,Math.PI,0])
  panel(thigh, 'steel', [[-5,-10],[5,-10],[7,8],[0,14],[-7,8]], 0, 5, 0.32)
  panel(thigh, 'armor', [[-4,-7],[4,-7],[5,8],[0,10],[-5,8]], 3, 1)
  for (const x of [-3,3]) box(thigh, 'black', [x,1,4], [1,12,1])
  panel(upper, 'steel', [[-3,16],[4,21],[6,31],[2,36],[-4,29]], 8, 4, 0.25)
  box(upper, 'armor', [0,25,10], [3,10,1], 0.2)
  const outer = group(upper, [5,27,6], [0,0.74,0])
  panel(outer, 'black', [[-6,-10],[-8,7],[0,18],[7,7],[7,-8],[2,-17]], 0, 4, 0.6)
  panel(outer, elite ? 'silver' : 'steel', [[-6,-9],[-6,7],[0,17],[5,8],[6,-5],[1,-15]], 2, 3, 0.5)
  panel(outer, elite ? 'violet' : 'red', [[-4,-7],[1,10],[4,5],[1,-12]], 4, 1)
  box(outer, light, [0,8,4.5], [2,6,0.5], 0.1)
  for (const y of [11,15]) loft(upper, 'black', [[y,16,18],[y+2,17,18]])
  tube(knee, 'black', [-7,0,0], [7,0,0], 6.5)
  tube(knee, 'steel', [7,0,0], [8,0,0], 4)
  tube(knee, light, [8,0,0], [8.5,0,0], 2)
  panel(knee, 'steel', [[-5,5],[0,10],[5,5],[4,-6],[0,-10],[-4,-6]], 6, 4, 0.45)
  panel(knee, elite ? 'violet' : 'armor', [[-4,4],[0,8],[4,4],[0,-7]], 8, 2)
  box(knee, light, [0,1,9.2], [3,5,0.6], 0.2)
  const shin = group(knee, [0,0,0], [front ? 0.08 : 0.14,0,0.12])
  loft(shin, 'black', [[-43,9,10],[-28,10,11],[-15,13,14,-1],[-3,11,11]])
  panel(shin, 'steel', [[-4,-8],[4,-8],[6,-14],[2,-38],[-2,-38],[-6,-14]], 4, 5, 0.4)
  panel(shin, 'armor', [[-4,-10],[4,-10],[0,-34]], 7, 1)
  const calf = group(shin, [5,-17,-3], [0,1.35,0])
  panel(calf, 'armor', [[-4,-9],[-6,4],[2,13],[6,7],[4,-9]], 0, 4, 0.5)
  panel(calf, elite ? 'silver' : 'red', [[-3,-6],[-5,4],[4,12],[3,-5]], 2, 2)
  box(calf, light, [0,3,3], [1,7,0.6])
  tube(shin, 'steel', [0,-40,-5], [0,-13,-6], 1.5)
  tube(shin, 'armor', [0,-35,-5], [0,-24,-6], 2.5)
  for (const y of [-29,-25,-21]) box(shin, 'black', [0,y,7.5], [3,1,0.7])
  const shoe = group(side, [19,0,front ? 3 : -6], [0,front ? 0.1 : 0.42,0])
  if (elite) tube(shoe, 'steel', [0,0.72,-5], [0,10,0], 1.5, 4)
  else loft(shoe, 'black', [[0,15,28,5],[4,16,28,5],[8,13,18]])
  loft(shoe, 'armor', [[0,12,15,11],[4,13,17,10],[10,12,13,2],[16,11,12]])
  box(shoe, elite ? 'violet' : 'red', [0,6,9], [10,2,6], 0.7, [0.44,0,0])
  for (let i = 0; i < 3; i++)
    box(shoe, 'black', [0,5+1.4*i,14-2*i], [10,1.4,3], 0.35, [0.55,0,0])
  box(shoe, 'steel', [0,3,17], [10,4,4], 0.9)
  tube(shoe, 'steel', [-6,11,0], [6,11,0], 4)
  tube(shoe, light, [6,11,0], [6.5,11,0], 2.5)
}

function eliteArm(side, carrying) {
  const arm = group(side, [21,140,0], [carrying ? -0.24 : -0.04,0,carrying ? 0.33 : 0.19])
  tube(arm, 'black', [0,0,0], [0,-65,0], 5, 3)
  oval(arm, 'armor', [0,0,0], [15,16,18])
  loft(arm, 'silver', [[-5,18,21],[3,17,20],[7,9,13]])
  for (const z of [4,-4]) {
    panel(arm, 'armor', [[-3,5],[7,15],[5,6],[13,-12],[4,-7]], z, 5, 0.3)
    panel(arm, 'silver', [[0,4],[6,13],[4,6],[12,-10],[5,-6]], z+2.5, 1)
  }
  box(arm, 'purple', [1,0,10], [8,2,1], 0, [0,0,-0.4])
  tube(arm, 'steel', [0,-9,0], [0,-24,0], 6, 4)
  for (const y of [-12,-16,-20])
    tube(arm, 'armor', [0,y,0], [0,y-1,0], 6, 5.8)
  tube(arm, 'armor', [-5,-29,0], [5,-29,0], 4)
  tube(arm, 'steel', [4,-29,0], [6,-29,0], 3)
  tube(arm, 'purple', [6,-29,0], [6.5,-29,0], 1.6)
  loft(arm, 'steel', [[-56,8,8],[-39,13,13],[-34,10,11]])
  panel(arm, 'violet', [[-4,-40],[3,-32],[5,-44],[0,-55]], 5, 2)
  box(arm, 'purple', [1,-42,6], [1,10,1])
  tube(arm, 'violet', [0,-54,0], [0,-58,0], 4.8, 4.3)
  box(arm, 'black', [0,-62,0], [8,8,7], 1.1)
  for (let i = 0; i < 4; i++) {
    const x = i*2-3
    for (const y of [-12,-16,-20])
    tube(arm, 'armor', [0,y,0], [0,y-1,0], 6, 5.8)
  tube(arm, 'armor', [x,-65,2], [x,-71,carrying ? 0 : 2], 1, 0.8)
    box(arm, 'violet', [x,-65,3], [1.8,3,2], 0.4)
  }
  tube(arm, 'armor', [-3,-61,1], [-6,-66,2], 1.5, 1)
  box(arm, 'steel', [0,-62,3.6], [6,4,1], 0.4)
  if (carrying) {
    box(arm, 'violet', [0,-70,0], [13,4,8], 0.9)
    panel(arm, 'purple', [[-3,-72],[3,-72],[2,-132],[0,-145],[-3,-131]], 0, 3)
    panel(arm, 'white', [[-1,-73],[1,-73],[0,-140]], 0, 3.3)
  }
}

export function android(name) {
  const elite = name === 'Elite Android'
  const light = elite ? 'purple' : 'scarlet'
  const root = group()
  frame(root, elite, light)
  mask(group(root, [0,0,1], [0,0.18,0]), elite, light)
  for (const sign of [-1,1]) {
    const side = group(root)
    side.scale.x = sign
    leg(side, elite, light, sign < 0)
    if (elite) eliteArm(side, sign < 0)
  }
  if (!elite) {
    const gear = arms()
    gear.traverse((part) => {
      if (part.material === materials.paint) part.material = materials.red
      if (part.material === materials.glow || part.material === materials.cyan)
        part.material = materials[light]
    })
    root.add(gear)
  }
  return root
}
