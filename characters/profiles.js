// Landmarks in the two 1536 × 1024 side sheets. Each suit has its own
// head and shoulder centers with their vertical spans, a line following
// the gauntlet, and horizontal offsets down the leg to the heel.
const a = 'ops-side-a', b = 'ops-side-b'
export const profiles = {
  Volt: {
    file: a, head: [183,50,222], sleeve: [170,188,350],
    cuff: [183,343,286,378], leg: [178,174,162,165],
  },
  Echo: {
    file: a, head: [479,62,212], sleeve: [465,198,347],
    cuff: [480,340,570,378], leg: [480,469,456,462],
  },
  Ghost: {
    file: a, head: [754,56,204], sleeve: [752,200,348],
    cuff: [755,347,852,377], leg: [761,754,742,746],
  },
  Glitch: {
    file: a, head: [1047,52,209], sleeve: [1040,203,355],
    cuff: [1058,347,1148,379], leg: [1050,1045,1030,1038],
  },
  Frost: {
    file: a, head: [1320,56,223], sleeve: [1320,178,347],
    cuff: [1327,345,1427,378], leg: [1332,1327,1312,1313],
  },
  Nova: {
    file: b, head: [167,74,229], sleeve: [162,207,354],
    cuff: [174,350,268,373], leg: [172,162,150,158],
  },
  Bulwark: {
    file: b, head: [458,64,211], sleeve: [443,176,345],
    cuff: [477,342,580,382], leg: [469,449,444,451],
  },
  Rift: {
    file: b, head: [748,86,207], sleeve: [751,205,349],
    cuff: [753,349,840,375], leg: [756,746,738,746],
  },
  Pyra: {
    file: b, head: [1035,81,219], sleeve: [1030,205,346],
    cuff: [1049,347,1138,379], leg: [1046,1031,1021,1026],
  },
  Sol: {
    file: b, head: [1305,59,221], sleeve: [1304,179,349],
    cuff: [1332,344,1432,381], leg: [1314,1305,1293,1299],
  },
}

// Each entry gives [u,v] at the center of a ring, then [du,dv] per
// pixel of depth. The forearms turn from vertical in the front sheet
// to almost horizontal in profile.
export function sideProjection(profile, part, rows, y) {
  const [x, a, b, c] = profile[part]
  const top = rows[0][0], bottom = rows.at(-1)[0]
  const t = (y - top) / (bottom - top)
  if (part === 'cuff') return [x + (b - x) * t, a + (c - a) * t, 0.32, -0.92]
  if (part === 'leg') {
    const sole = profile.file === 'ops-side-a' ? 956 : 944
    const v = 410 + (sole - 410) * t
    // The knee is forward, the calf falls back and the ankle is upright.
    const mix = (left, right, f) => left + (right - left) * f
    const u = t < 0.46 ? mix(x, a, t / 0.46) :
      t < 0.62 ? mix(a, b, (t - 0.46) / 0.16) :
      mix(b, c, (t - 0.62) / 0.38)
    return [u, v, 0.91, 0]
  }
  return [x, a + (b - a) * t, 0.96, 0]
}
