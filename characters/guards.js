import { plate, surface } from './armor.js'
import { torsos, sleeves } from './body-shapes.js'
import { heads } from './head-shapes.js'
import { legs } from './leg-shapes.js'
import { heroLeg } from './hero.js'
import { box, group, tube } from './parts.js'

// Volt's chest, ear housings and greaves match the fittings on the
// articulated Tidebreak mesh, here fitted to the two-handed lobby stance.
const head = surface(heads.Volt, {curve: .96})
const collar = surface(torsos.Volt)
const shoulder = surface(sleeves.Volt)
const pack = surface(torsos.Volt, {rear: true})

export function voltDetails(root, suit) {
  const ground = suit.atlas[4]
  plate(root, suit, 1, head, 'Helmet', [[-14,56],[14,56],[10,74],[-10,74]], 4)
  plate(root, suit, 1, collar, 'Breastplate', [[-28,206],[28,206],[23,230],[-23,230]], 5)
  box(root,'black',[0,ground-235,68],[32,7,6],1)
  box(root,'cyan',[0,ground-235,71],[26,3,1.5],.4)
  for (const sign of [-1,1]) {
    const mount = group(root)
    mount.scale.x = sign
    const ear = group(mount,[45,ground-103,0],[0,Math.PI/2,0])
    ear.name = 'Earpiece'
    tube(ear,'black',[0,0,-7],[0,0,8],20,20,24)
    tube(ear,'steel',[0,0,8],[0,0,11],19,16,24)
    tube(ear,'armor',[0,0,11],[0,0,12],15,13,24)
    tube(ear,'cyan',[0,0,12],[0,0,13],11,11,24)
    tube(ear,'black',[0,0,13],[0,0,14],9,9,24)
    plate(mount, suit, sign, head, 'Temple', [[15,48],[25,56],[25,68],[15,78],[12,68]], 4)
    plate(mount, suit, sign, collar, 'Harness', [[28,204],[48,191],[63,209],[54,226],[31,223]], 6)
    plate(mount, suit, sign, collar, 'Chest', [[39,240],[62,227],[68,245],[51,269],[36,259]], 6)
    plate(mount, suit, sign, pack, 'Back panel', [[27,214],[40,194],[60,205],[57,228],[34,241]], 6, true)
    plate(mount, suit, sign, shoulder, 'Pauldron', [[77,205],[94,185],[109,192],[124,218],[114,240],[89,232]], 6)
  }
}

const guards = {
  Bratatat: {
    depth: surface(heroLeg, {origin: 760}),
    panels: [
      ['Thigh', [[58,493],[83,460],[94,474],[104,518],[92,579],[61,566]]],
      ['Knee', [[52,642],[61,620],[85,621],[97,644],[83,687],[57,681]]],
      ['Shin', [[59,701],[83,720],[100,707],[98,764],[76,792],[59,756]]],
      ['Ankle', [[80,850],[115,850],[124,872],[116,894],[81,884],[75,868]]],
    ],
  },
  Volt: {
    depth: surface(legs.Volt),
    panels: [
      ['Thigh', [[52,451],[66,437],[76,446],[85,483],[83,527],[62,530]]],
      ['Knee', [[47,626],[56,607],[77,613],[88,638],[75,664],[56,659]]],
      ['Shin', [[53,682],[71,693],[94,681],[91,734],[82,779],[66,771]]],
    ],
  },
}

export function legGuards(parent, suit, side, pose) {
  const kit = guards[suit.name]
  if (!kit) return
  for (const [label, outline] of kit.panels)
    plate(parent, suit, side, kit.depth, label, outline, 6, false, pose)
}
