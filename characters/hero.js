import { group, halo, panel, tube, box } from './parts.js'
import { plate, surface } from './armor.js'

// Unlike the operators, the hero also has a profile view at x=760.
export const heroHead = [
    [17,0,0,769,769], [18,0,16,746,786], [24,0,27,732,802],
    [31,0,34,721,814], [42,0,40,717,823], [52,0,43,715,825],
    [62,0,44,713,821], [76,0,45,712,822], [83,0,45,713,819],
    [90,0,44,715,818], [100,0,42,719,819], [105,0,41,724,820],
    [110,0,39,731,820], [118,0,36,746,821], [125,0,32,757,819],
    [133,0,25,771,817], [141,0,15,790,816], [144,0,1,802,805],
]

export const heroTorso = [
  [103,0,0,757,757], [117,0,27,727,788], [131,0,41,714,792],
  [150,0,45,708,797], [160,0,74,695,800], [183,0,93,678,817],
  [207,0,97,671,831], [246,0,91,670,836], [278,0,81,689,830],
  [299,0,72,703,821], [326,0,62,711,819], [355,0,62,712,819],
  [369,0,67,710,819], [375,0,80,705,829], [405,0,84,705,833],
  [411,0,77,709,828], [440,0,76,702,820], [464,0,67,703,818],
  [485,0,45,718,811], [496,0,8,746,786], [496,0,0,766,766],
]

export const heroSleeve = [
  [162,115,0,750,750], [170,109,13,729,777], [180,113,26,711,783],
  [198,116,36,701,790], [220,117,41,695,795], [244,120,41,693,794],
  [250,123,36,702,780], [269,123,28,705,772], [295,132,29,704,775],
  [307,139,27,711,768], [332,148,23,713,768],
]

export const heroLeg = [
  [404,45,32,721,811], [438,44,41,706,817], [455,48,44,702,822],
  [488,50,52,710,817], [518,55,53,716,821], [555,60,49,714,815],
  [598,65,37,725,804], [615,66,31,728,800], [627,70,32,725,804],
  [647,75,33,714,809], [674,76,31,709,795], [700,83,39,690,783],
  [735,87,42,682,778], [757,89,39,684,773], [786,93,30,690,767],
  [820,97,25,698,763], [840,100,25,696,761], [850,102,31,694,773],
  [871,103,33,689,775], [892,104,31,695,766], [903,105,30,695,785],
  [928,106,33,688,807], [941,110,35,683,821], [954,112,38,683,842],
  [975,113,40,683,850], [985,113,40,683,850], [985,113,0,763,763],
]

export function chestRelief(x, y) {
  return 12 * Math.exp(-((x / 34) ** 2 + ((y - 246) / 34) ** 2))
}

// Recess the lens inside two stepped, segmented rims at the center of
// the breastplate. The glow disk is only used by the real-time viewer.
function reactor(root, ground) {
  const hub = group(root, [0,ground-246,0])
  hub.name = 'Chest core'
  const ring = (finish, start, end, r, cap = r, sides = 48) =>
    tube(hub,finish,[0,0,start],[0,0,end],r,cap,sides)
  ring('black',64,83,38,37,24)
  ring('steel',82.8,86,36,34,24)
  ring('armor',86,87.6,32,31,24)
  ring('orange',87.5,88.5,29)
  ring('gold',88.4,90.5,26,25)
  ring('wine',90.4,91.5,24)
  ring('orange',91.4,93,22,20)
  ring('gold',93,93.5,18.5,18)
  ring('orange',93.5,94.5,16.8,15)
  ring('hot',94.5,95,13,12)
  halo(hub, 0xff8a1a, [0,0,96], 38)
  for (let i = 0; i < 16; i++) {
    const slot = group(hub, null, [0,0,i * Math.PI / 8])
    panel(slot, i % 4 ? 'armor' : 'steel', [[-4,26],[4,26],[5,33],[-5,33]], 89, 5, .52)
    if (i % 2) box(slot, 'orange', [0,29,91.6], [3.4,3,.6])
    else {
      tube(slot, 'black', [0,30,91.4], [0,30,92], 2.2, 2.2, 8)
      tube(slot, 'silver', [0,30,92], [0,30,92.6], 1.45, 1.3, 6)
    }
  }
}

const breast = surface(heroTorso, { origin: 760, offset: chestRelief })
const pack = surface(heroTorso, { origin: 760, rear: true })
const shoulder = surface(heroSleeve, { origin: 760 })
const helmet = surface(heroHead, { origin: 760, curve: .96 })

function armor(side, suit, sign) {
  const ground = suit.atlas[4]
  const cover = (label, outline, lift = 6, shape = breast) =>
    plate(side, suit, sign, shape, label, outline, lift, shape === pack)
  cover('Visor', [[3,18],[16,20],[21,26],[16,45],[3,45]], 4, helmet)
  cover('Temple', [[22,29],[33,35],[39,49],[37,65],[32,61],[28,47],[20,42]], 4.5, helmet)
  cover('Harness buckle', [[44,165],[54,159],[72,166],[61,187],[49,182]], 6)
  cover('Chest', [[19,196],[46,182],[69,191],[72,199],[34,219],[25,213]], 8)
  cover('Chest trim', [[43,218],[72,203],[79,219],[49,236]], 6)
  cover('Ribs', [[51,240],[80,226],[81,248],[55,266],[49,261]], 5)
  cover('Upper abdomen', [[2,301],[12,300],[31,279],[47,288],[32,308],[2,326]])
  cover('Lower abdomen', [[2,335],[26,318],[22,342],[2,355]], 5)
  cover('Belt', [[4,389],[26,384],[23,414],[14,428],[3,428]], 7)
  cover('Pauldron', [[94,179],[112,170],[135,189],[152,219],[156,246],[142,251],[124,230],[94,216]], 8, shoulder)
  cover('Back harness', [[25,179],[39,162],[57,172],[49,211],[29,212]], 7, pack)
  cover('Lower harness', [[41,221],[66,211],[71,247],[45,269],[37,258]], 7, pack)
  cover('Power pack', [[2,161],[24,165],[31,219],[24,289],[2,297]], 10, pack)
  for (const [x,y] of [[31,211],[62,194],[48,191],[36,291],[17,400]]) {
    const z = breast(x,y)
    tube(side,'armor',[x,ground-y,z+4],[x,ground-y,z+9],2.3,1.95,10)
    tube(side,'steel',[x,ground-y,z+9],[x,ground-y,z+9.55],1.45,1.25,6)
  }
  const mount = group(side, [56,ground-175,breast(56,175)+6], [-.44,.42,-.3])
  mount.name = 'Epaulet'
  box(mount,'black',[0,1,0],[14,12,7],1)
  box(mount,'steel',[0,2,3.5],[10,7,3],.6)
  box(mount,'gold',[0,1,5],[7,4,1],.42)
  const stripe = (x,y) => [x,ground-y,breast(x,y)+7]
  tube(side,'orange',stripe(53,225),stripe(70,216),1.45)
  tube(side,'hot',stripe(57,248),stripe(63,245),1.4)
}

export function heroDetails(root, suit) {
  const ground = suit.atlas[4]
  reactor(root, ground)
  const connector = group(root, [0,ground-198,63], [-.42,0,0])
  connector.name = 'Collar'
  panel(connector, 'armor', [[-18,7],[-15,13],[15,13],[18,7],[12,-9],[-12,-9]], 6, 8, 1.2)
  box(connector,'steel',[0,1,10],[24,9,3],1.1)
  box(connector,'orange',[0,1,11.6],[16,4,1])
  box(root,'black',[0,ground-36,63],[21,11,9],1)
  box(root,'orange',[0,ground-36,68],[16,5,2],.55)
  for (const row of [250,263,276]) {
    const z = pack(0,row)
    box(root,'armor',[0,ground-row,z-9],[45,12,9],1.3)
    box(root,'orange',[0,ground-row,z-14],[32,5,1],.4)
  }
  for (const sign of [-1, 1]) {
    const side = group(root)
    side.scale.x = sign
    armor(side, suit, sign)
    const ear = group(root, [sign * 39, ground - 86, -3], [0, sign * Math.PI / 2, 0])
    ear.name = 'Earpiece'
    tube(ear, 'black', [0,0,-7], [0,0,7], 27, 26, 24)
    tube(ear, 'red', [0,0,7], [0,0,12], 25, 22, 24)
    tube(ear, 'armor', [0,0,12], [0,0,15], 21, 19, 24)
    tube(ear, 'orange', [0,0,15], [0,0,16], 13, 13, 24)
    tube(ear, 'black', [0,0,16], [0,0,17], 11, 10, 24)
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3
      const x = Math.cos(a) * 16, y = Math.sin(a) * 16
      tube(ear, 'steel', [x,y,14.8], [x,y,15.8], 1.5, 1.2, 6)
    }
    const fin = group(root, [sign * 36, ground - 63, 34], [-0.82, 0, -sign * 0.22])
    fin.scale.x = sign
    panel(fin, 'steel', [[-4,-4],[6,-4],[9,11],[6,74],[-5,17]], 0, 6, 1)
    panel(fin, 'silver', [[-3,7],[7,13],[6,73],[-5,18]], 3, 2, 0.4)
    tube(fin, 'gold', [1,5,3], [1,5,5], 3)
  }
}
