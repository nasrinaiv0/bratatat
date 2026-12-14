import {
  BufferGeometry, Color, DodecahedronGeometry, DoubleSide,
  Float32BufferAttribute, IcosahedronGeometry, MeshStandardMaterial,
} from 'three'

// Curved fronds and stems use shared local geometry across the island.
// Flexibility increases from the root to the tip of each leaf.
function geometry() {
  const point = [], paint = [], flex = [], index = []
  return {
    add(x,y,z,color,weight = 0) {
      point.push(x,y,z)
      paint.push(color.r,color.g,color.b)
      flex.push(weight)
      return flex.length - 1
    },
    quad(a,b,c,d) {
      index.push(a,b,c, b,d,c)
    },
    build() {
      const geo = new BufferGeometry()
      geo.setAttribute('position', new Float32BufferAttribute(point, 3))
      geo.setAttribute('color', new Float32BufferAttribute(paint, 3))
      geo.setAttribute('flex', new Float32BufferAttribute(flex, 1))
      geo.setIndex(index)
      geo.computeVertexNormals()
      return geo
    },
  }
}

function palmTrunk(level) {
  const stem = geometry()
  const segments = 6 + level, rings = 9 + level * 3
  const bark = new Color()
  for (let i = 0; i <= rings; i++) {
    // Small offsets between adjacent growth rings.
    for (let half = 0; half <= 1; half++) {
      const t = (i + half * .81) / rings
      const radius = .023 + .014 * (1-t) ** 3 + .018 * Math.exp(-t * 14) - half * .0014
      bark.setHex(i > rings - 2 ? 0x546539 : half ? 0x826c55 : 0xa68d6e)
      for (let j = 0; j <= segments; j++) {
        const angle = j * Math.PI * 2 / segments
        const k = stem.add(t * t * .18 + radius * Math.cos(angle),
          t + .006 * Math.sin(angle * 2 + i), radius * Math.sin(angle), bark)
        if (j && (half || i)) stem.quad(k - segments - 2,k - 1,k - segments - 1,k)
      }
    }
  }
  return stem.build()
}

function palmFronds(level, random) {
  const leaves = geometry()
  const sections = level < 0 ? 4 : [6,10,14,17,20][level]
  const tints = [0x638a2d,0x97ad42,0x496d27,0x7a9835]
  for (let j = 0; j < 14; j++) {
    const a = j * 2.4, sin = Math.sin(a), cos = Math.cos(a)
    const rise = .65 + .155 * j
    const length = 3.2 + random() * .6 - .006 * j * j
    const color = new Color(tints[j % tints.length])
    // The long central rib arches outwards, then bends under gravity.
    function vertex(t, spread, droop, tint) {
      const r = t * length
      return leaves.add(r * sin + spread * cos, t * (rise - t * 2.22) - droop,
        r * cos - spread * sin, tint, t)
    }
    // At the forest edge the individual leaflets cover less than a pixel.
    // Keep the curved silhouette and wind deformation with a continuous blade.
    if (level < 0) {
      for (let i = 0; i <= sections; i++) {
        const t = i / sections
        const width = .036 + .49 * Math.sin(t * Math.PI)
        const k = vertex(t,-width,.12*width,color)
        vertex(t,width,.32*width,color)
        if (i) leaves.quad(k - 2,k - 1,k,k + 1)
      }
      continue
    }
    const stalk = new Color(0x9c9143)
    for (let i = 0; i <= sections; i++) {
      const t = i / sections
      const k = vertex(t,-.025,0,stalk)
      vertex(t,.025,0,stalk)
      if (!i) continue
      leaves.quad(k - 2,k - 1,k,k + 1)
      for (const side of [-1,1]) {
        // Sweep broad split leaflets out from each side of the rib.
        const size = (.14 + .45 * Math.sin(Math.PI * t)) * (.84 + .32 * random())
        const offset = 1.28 / sections
        const blade = color.clone().multiplyScalar(.76 + random() * .5)
        const root = vertex(t - offset,0,0,color)
        vertex(t,0,0,color)
        vertex(t - offset + .074,side * size * .69,.095,blade)
        vertex(t + .061,side * size * .69,.095,blade)
        const end = t + .10 + .06 * random()
        const drop = size * (.56 + random() * .58)
        vertex(end - .013,side * size,drop,blade)
        vertex(end,side * size,drop,blade)
        leaves.quad(root,root + 1,root + 2,root + 3)
        leaves.quad(root + 2,root + 3,root + 4,root + 5)
      }
    }
  }
  return leaves.build()
}

function undergrowth(random, wide) {
  const fan = geometry()
  const count = wide ? 13 : 9
  for (let i = 0; i < count; i++) {
    const angle = 2.4 * i, sin = Math.sin(angle), cos = Math.cos(angle)
    const height = .5 + .65 * random()
    const spread = .22 + .6 * random()
    const sections = wide ? 4 : 2
    for (let j = 0; j <= sections; j++) {
      const t = j / sections, r = t ** 1.5 * spread
      const width = (wide ? .119 : .036) * Math.sin(.1 + t * 3.02)
      const y = height * t * (1 - spread * t * .66)
      const color = new Color(wide ? 0xc2df97 : 0xe4dfa1).multiplyScalar(.25 + t)
      const k = fan.add(r * cos + width * sin,y,r * sin - width * cos,color,t)
      fan.add(r * cos - width * sin,y + width * .63,r * sin + width * cos,color,t)
      if (j) fan.quad(k - 2,k - 1,k,k + 1)
    }
  }
  return fan.build()
}

function leaves(clock, strength) {
  const material = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: .74 })
  material.onBeforeCompile = shader => {
    shader.uniforms.windTime = clock
    shader.uniforms.wind = strength
    shader.vertexShader = 'uniform float windTime, wind; attribute float flex;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        float phase = dot(instanceMatrix[3].xz + position.xz,vec2(.85,.48));
        float breeze = .6 * sin(phase + windTime * 1.75) + .4 * sin(phase * 3.2 + windTime * 2.8);
        transformed += flex * flex * wind * breeze * vec3(.86,.32,.27);
      `)
  }
  return material
}

export function vegetation(scene, level, ground, obstacle, batch, random, canopy) {
  const stone = new DodecahedronGeometry(1,1)
  const p = stone.attributes.position
  const colors = []
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const n = Math.sin(x * 7.6 + z * 6.1) * Math.sin(y * 4)
    const r = 1 + .21 * n
    p.setXYZ(i,x * r,y * (.96 + .19 * n),z * r)
    const c = .52 + .38 * y + .26 * n
    colors.push(c,c,c)
  }
  stone.setAttribute('color',new Float32BufferAttribute(colors,3))
  stone.computeVertexNormals()
  const rocks = batch(scene,stone,new MeshStandardMaterial({ vertexColors: true }))
  const boulders = [
    [-5.5,2,1.58], [-4.7,2.2,.78], [9.9,.6,1.26], [10.7,1.5,.86],
    [-12,-1,2.1], [-15,-3,3.1], [-18,-1,2.3], [17,-4,3.3], [20,-4.2,3.6],
    [-22,8,2.9], [21,9,2.2], [15,17,2.8], [-4.6,20,1.75], [6,22,2.5],
  ]
  for (const [x,z,r] of boulders) {
    const base = ground(x,z)
    rocks(0xaaa99e,x,base,z,r,r * .79,r,random() * 3,.2)
    obstacle(x,base - r * .5,z,r * 1.46,r * 1.23,r * 1.46)
  }
  rocks.build()
  const trunk = batch(scene,palmTrunk(level),new MeshStandardMaterial({ vertexColors: true }))
  const clock = { value: 0 }, strength = { value: .1 }
  const foliage = leaves(clock,strength)
  // Keep solid obstacles identical at every graphics setting.
  const palms = [
    [-6.7,3.85,6.45,.35], [-10.7,2.75,5.34,-.45], [10.4,3.4,7.4,2.66],
    [13.7,1.95,5.42,4.75], [-13.1,4.4,8.35,1.04], [-15.3,6.3,5,-1.3],
    [17.6,5.3,8,1.7], [16.4,9,6.53,-1.57], [13.6,16.3,6.48,-2.4],
    [8.5,14.6,5.71,-.9], [-5.75,14,5.9,-.96], [-5.32,17.42,7.45,.1],
  ]
  for (let i = 0; i < 35; i++) {
    const x = i < 20 ? (i % 2 ? 1 : -1) * (18 + random() * 9) : random() * 45 - 22.5
    const z = i < 20 ? 3 + random() * 18 : 18.5 + random() * 7
    palms.push([x,z,4 + random() * 5.5,random() * 6.28])
  }
  const fronds = batch(scene,palmFronds(level,random),foliage)
  const fringe = batch(scene,palmFronds(level < 2 ? -1 : 0,random),foliage,false)
  for (const [x,z,h,yaw] of palms) {
    const base = ground(x,z)
    const y = base - .23
    const scale = h * .135
    trunk(0xffffff,x,y,z,h,h,h,yaw)
    const top = z > 17 || Math.abs(x) > 17 ? fringe : fronds
    top(0xffffff,x + h * .18 * Math.cos(yaw),y+h,z - h * .18 * Math.sin(yaw),
      scale,scale,scale,random() * 6.28)
    obstacle(x,base - .12,z,.51,h,.51)
  }
  trunk.build()
  fronds.build()
  fringe.build()

  const pebbles = batch(scene,new IcosahedronGeometry(1),new MeshStandardMaterial({ roughness: .87 }),false)
  for (let i = 0; i < (level ? 270 + 230 * level : 105); i++) {
    const x = random() * 48 - 24
    const z = i % 3 ? random() * 18 - 2 : Math.sin(x) * .33 + random() * 1.5
    const r = .018 + .103 * random() ** 3
    pebbles(random() > .5 ? 0xa08664 : 0xf4d5a7,x,ground(x,z),z,r,r * .5,r * 1.3,random() * 6)
  }
  pebbles.build()
  const shrubs = batch(scene,undergrowth(random,true),foliage,level > 1)
  const grass = batch(scene,undergrowth(random,false),foliage,false)
  const forest = batch(scene,new IcosahedronGeometry(1),canopy,false)
  const greens = [0x6e9638,0x80a832,0x50803e,0x9bab44,0x4e7636,0x88b983]
  for (let i = 0; i < (level ? 520 + 280 * level : 300); i++) {
    let x = random() * 53 - 26, z = 1.3 + random() * 23
    if (i < 150) {
      const center = palms[i % palms.length]
      x = center[0] + random() * 3 - 1.5
      z = center[1] + random() * 3 - 1.5
    }
    if ((Math.abs(x) < 3 && z < 19) || (x > 5.1 && x < 8.5 && z < 18) || (x < -4 && x > -10 && z > 5 && z < 12)) continue
    const scale = .13 + Math.min(1, Math.abs(x) * .064) * (.1 + random() ** 2) * (z > 15 ? 1.42 : 1)
    const y = ground(x,z) - .036
    const color = greens[Math.floor(random() * greens.length)]
    if (Math.abs(x) > 21 || z > 19) forest(0x375633,x,y,z,scale * 1.8,scale * 2.3,scale * 1.8)
    else if (i % 3 === 0) shrubs(color,x,y,z,scale,scale * 1.62,scale,random() * 5)
    else grass(color,x,y,z,scale,scale,scale,random() * 5)
  }
  // Low clusters on the lagoon floor, away from relay and pier colliders.
  // The shared flex attribute lets them sway in the current at no extra draw.
  for (let i = 0; i < 130 + 50 * level; i++) {
    const x = random() * 40 - 20, z = -4.5 - random() * 18
    if (Math.abs(x-7)<1.9 || Math.hypot(x+6,z+10.5)<1.45) continue
    const size = .18 + .44 * random()
    grass(i%2 ? 0x1e8b71 : 0x5fb395, x,ground(x,z)-.01,z,size,2.25*size,size,random()*6)
  }
  shrubs.build()
  grass.build()
  forest.build()
  return (time,rain) => {
    clock.value = time
    strength.value = .13 + .18 * rain
  }
}
