import {
  BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial, Vector3,
} from 'three'
import { group, oval, tube } from './parts.js'
import { arms } from './arms.js'
import { heroHead, heroTorso, heroSleeve, heroLeg, heroDetails, chestRelief } from './hero.js'
import { legGuards, voltDetails } from './guards.js'
import { heads } from './head-shapes.js'
import { torsos, sleeves } from './body-shapes.js'
import { legs } from './leg-shapes.js'
import { profiles, sideProjection } from './profiles.js'

// File, centers of the two views, top, ground, optional nose height.
// Small variations in scale and stance are preserved between suits.
const suits = {
  Bratatat: ['bratatat', 298, 1236, 10, 986, 104],
  Volt: ['volt-nova', 194, 578, 38, 930, 124],
  Ghost: ['ghost-rift', 205, 579, 64, 929],
  Nova: ['volt-nova', 960, 1344, 42, 930, 134],
  Bulwark: ['echo-bulwark', 957, 1345, 64, 900],
  Glitch: ['glitch-pyra', 205, 561, 45, 931, 145],
  Echo: ['echo-bulwark', 201, 567, 69, 900, 144],
  Pyra: ['glitch-pyra', 958, 1347, 31, 931, 145],
  Frost: ['frost-sol', 192, 576, 50, 931, 134],
  Rift: ['ghost-rift', 960, 1344, 70, 929],
  Sol: ['frost-sol', 947, 1350, 41, 931, 112],
}

export function suitTextures(name) {
  if (!suits[name]) return []
  const file = suits[name][0]
  return profiles[name] ? [file, profiles[name].file] : [file]
}

function suitMaterial([map, profile]) {
  if (!map) return new MeshStandardMaterial({ color: 0x647591 })
  const material = new MeshStandardMaterial({ map, roughness: 0.78, metalness: 0.04 })
  // The second UV set blends in the profile around the edges of each
  // plate. Weights stay attached to the surface throughout the turn.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = 'attribute vec3 sideUV; varying vec4 vSideUV;\n' +
      shader.vertexShader.replace('#include <uv_vertex>', `
        #include <uv_vertex>
        vSideUV = vec4(sideUV, position.y);
      `)
    shader.uniforms.profileMap = { value: profile || map }
    shader.fragmentShader = 'uniform sampler2D profileMap; varying vec4 vSideUV;\n' +
      shader.fragmentShader.replace('#include <map_fragment>', `
        vec3 side = vSideUV.z < 0.0
          ? texture2D(map, vSideUV.xy).rgb
          : texture2D(profileMap, vSideUV.xy).rgb;
        vec3 paint = mix(texture2D(map, vMapUv).rgb, side, abs(vSideUV.z));
        // The painted sheets have no material channels. Estimate masks
        // in linear light, keeping warm skin on the face non-metallic.
        float value = max3(paint);
        float low = min(paint.r, min(paint.g, paint.b));
        float colorRange = value - low;
        float skin = smoothstep(154., 159., vSideUV.w)
          * smoothstep(.0, .07, paint.r - paint.b)
          * smoothstep(.15, .36, paint.g / max(.001, paint.r));
        float shell = smoothstep(.04, .22, value) * (1. - skin);
        float steel = shell * (1. - smoothstep(.06, .25, colorRange));
        float led = smoothstep(.8, .98, value) * smoothstep(.36, .72, max(paint.b, paint.g))
          * (1. - skin);
        diffuseColor.rgb *= paint;
        totalEmissiveRadiance += paint * led * .82;
      `).replace('#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, .42, shell) - .06 * steel - .17 * skin;
      `).replace('#include <metalnessmap_fragment>', `
        #include <metalnessmap_fragment>
        metalnessFactor = (metalnessFactor * (1. - skin) + .16 * shell + .27 * steel) * (1. - led);
      `).replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        // Shallow relief at plate seams using derivatives of the existing
        // sample. Orthographic view axes are aligned with screen X and Y.
        float height = sqrt(value);
        vec3 slope = vec3(dFdx(height), dFdy(height), 0.);
        normal = normalize(normal - slope * (.35 * shell * (1. - led)));
      `)
  }
  return material
}

// Rows give height in the sheet, horizontal offset from center, half
// width, and the two limits of the section in the right-facing view.
function shell(parent, { name, atlas, finish, profile }, rows, {
  side = 1, squareness = 0.83, part, shape,
} = {}) {
  const [, front, rear, , ground, nose] = atlas
  // Bratatat's Z measurements are absolute coordinates in the main atlas.
  const origin = name === 'Bratatat' ? 760 : 0
  const positions = [], uv = [], sideUV = [], indices = []
  const segments = part === 'head' && nose ? 36 : 16
  const curve = n => Math.sign(n) * Math.abs(n) ** squareness
  for (const half of [1, -1]) {
    for (const [row, [y, center, radius, near = 0, far = 0]] of rows.entries()) {
      const projection = part && profile && sideProjection(profile, part, rows, y)
      // Leave the eyes and visor on the frontal island. Otherwise the
      // profile would repeat the nearest eye at a three-quarter turn.
      const face = projection && half > 0 && part === 'head' && nose && y > nose - 38
      for (let i = 0; i <= segments; i++) {
        const theta = Math.PI * (i / segments - 0.5)
        const dx = curve(Math.sin(theta)) * half
        const dz = curve(Math.cos(theta)) * half
        const x = center + radius * dx
        const z = (near + far + (far - near) * dz) / 2
        const u = center + 0.94 * radius * dx
        const v = 1 - y / 1024
        const f = (front + side * u) / 1536, b = (rear - side * u) / 1536
        uv.push(half > 0 ? f : b, v)
        const blend = Math.min(1, Math.max(0, ((face ? 0.59 : 0.74) - Math.abs(dz)) / 0.28))
        if (projection) {
          const [u0, v0, du, dv] = projection
          const depth = part === 'cuff' ? dz * radius : z
          // Both sides of the boots and shins share plates. The upper
          // thigh carries equipment only on the outside.
          const inner = part === 'leg' && dx < 0
          const mask = inner ? Math.min(1, Math.max(0, (y - 560) / 70)) : 1
          sideUV.push((u0 + du * depth) / 1536, 1 - (v0 + dv * depth) / 1024, blend * mask)
        } else if (origin && part && part !== 'cuff') {
          // His profile artwork has a resting hand in front of the thigh.
          const mask = part === 'leg' ? Math.min(1, Math.max(0, (y - 518) / 37)) : 1
          sideUV.push(z / 1536, v, blend * mask)
        } else {
          // Cross-fade between front and back where no profile exists.
          sideUV.push(half > 0 ? b : f, v, -Math.max(0, 0.5 - Math.abs(dz) * 1.7))
        }
        if (shape) positions.push(...shape(x, y, z - origin, dx, dz, radius))
        else positions.push(x, ground - y, z - origin)
        if (!i || !row) continue
        const d = positions.length / 3 - 1, a = d - segments - 2
        indices.push(a, d - 1, a + 1, a + 1, d - 1, d)
      }
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geo.setAttribute('sideUV', new Float32BufferAttribute(sideUV, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mesh = new Mesh(geo, finish)
  mesh.name = part || 'Torso'
  parent.add(mesh)
}

// Texture coordinates along each gauntlet from elbow to cuff.
const gauntlets = {
  Bratatat: [[335,158,25],[359,168,34],[385,178,32],[416,193,23],[438,201,21]],
  Volt: [[323,123,17],[351,132,27],[385,143,23],[409,153,15],[432,158,16]],
  Ghost: [[342,115,20],[366,127,24],[394,135,22],[424,144,14],[444,151,17]],
  Nova: [[333,117,17],[356,123,20],[381,137,19],[412,145,12],[431,155,15]],
  Bulwark: [[323,145,24],[355,146,29],[381,149,28],[419,158,18],[446,164,18]],
  Glitch: [[344,96,14],[367,108,23],[393,117,19],[425,131,12],[449,137,13]],
  Echo: [[335,110,16],[358,118,23],[379,126,22],[407,135,14],[433,144,13]],
  Pyra: [[345,112,13],[370,119,20],[396,126,21],[431,142,14],[451,150,14]],
  Frost: [[325,112,16],[350,121,20],[376,131,19],[404,143,12],[424,152,14]],
  Rift: [[333,109,16],[356,116,18],[384,126,21],[410,137,15],[439,145,14]],
  Sol: [[329,119,17],[355,128,26],[383,139,23],[410,147,18],[435,154,18]],
}

function sleeve(root, suit, side, wrist) {
  const { name, cm, atlas } = suit
  const rows = sleeves[name] || heroSleeve
  const elbow = new Vector3(side * rows.at(-1)[1] * cm, side < 0 ? 113 : 107, 3)
  const upper = group(root)
  upper.scale.set(side * cm, cm, cm)
  shell(upper, suit, rows, {
    side, part: 'sleeve',
    shape(x, y, z) {
      // Bend the sleeves to meet the two different wrist positions.
      const t = Math.max(0, (y - 250) / (rows.at(-1)[0] - 250))
      return [x, atlas[4] - y + t * (elbow.y / cm - atlas[4] + rows.at(-1)[0]), z + t * 18]
    },
  })
  const guard = group(root, elbow.toArray())
  const axis = wrist.sub(elbow)
  const length = axis.length()
  guard.quaternion.setFromUnitVectors(new Vector3(0, -1, 0), axis.normalize())
  guard.scale.x = side
  const cuff = gauntlets[name]
  const width = cuff[1][2] * cm
  oval(guard, 'suit', [0,0,0], [width * 1.95, width * 2, width * 2.2])
  tube(guard, 'black', [0,-2,0], [0,-length,0], width * 0.92, 4.2)
  shell(guard, suit, cuff, {
    side, part: 'cuff',
    shape(x, y, z, dx, dz, radius) {
      const t = (y - cuff[0][0]) / (cuff.at(-1)[0] - cuff[0][0])
      return [dx * radius * cm * 1.18, -t * length, dz * radius * cm * 1.25]
    },
  })
}

// Refine just the face. The painted nose, brows, lips and cheekbones
// would otherwise fall between rings of the original helmet contour.
function faceRows(rows, nose) {
  if (!nose) return rows
  const out = [rows[0]]
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1], b = rows[i]
    if (b[0] > nose - 34 && a[0] < nose + 34) {
      const n = Math.ceil((b[0] - a[0]) / 2.5)
      for (let j = 1; j < n; j++)
        out.push(a.map((v,k) => v + (b[k] - v) * j/n))
    }
    out.push(b)
  }
  return out
}

function features(x, y) {
  x = Math.abs(x)
  const hill = (cx, cy, w, h) => Math.exp(-(((x-cx)/w)**2 + ((y-cy)/h)**2))
  return 6 * hill(0,-9,5,15) + 8 * hill(0,0,6,5) + 3.1 * hill(6,1,4,4)
    + 2.6 * hill(16,-26,12,4) - 3.3 * hill(16,-19,10,5) + 3.4 * hill(22,-9,9,8)
    + 1.8 * hill(0,11,12,3) + 2 * hill(0,16,11,3) - 1.9 * hill(0,21,10,4)
    + 2.3 * hill(0,28,11,6)
}

export function operator(name, textures = []) {
  const atlas = suits[name]
  const [, , , top, ground, nose] = atlas
  const cm = 182 / (ground - top)
  const suit = {
    name, atlas, cm, finish: suitMaterial(textures),
    profile: textures[1] && profiles[name],
  }
  const root = group()
  const body = group(root)
  body.scale.setScalar(cm)
  shell(body, suit, faceRows(heads[name] || heroHead, nose), {
    squareness: 0.96, part: 'head',
    shape(x, y, z, dx, dz) {
      if (nose && dz > 0) z += features(x, y - nose) * Math.min(1, dz * 2)
      return [x, ground - y, z]
    },
  })
  shell(body, suit, torsos[name] || heroTorso, {
    shape(x, y, z) {
      if (name === 'Bratatat' && z > 0)
        z += chestRelief(x, y)
      return [x, ground - y, z]
    },
  })
  if (name === 'Bratatat') heroDetails(body, suit)
  if (name === 'Volt') voltDetails(body, suit)
  for (const side of [-1, 1]) {
    const leg = group(body)
    leg.scale.x = side
    function pose(x, y, z) {
      const stance = (y - 400) / (ground - 400)
      return [x + 0.12 * stance * z, ground - y, z - side * stance * 18]
    }
    shell(leg, suit, legs[name] || heroLeg, { side, part: 'leg', shape: pose })
    legGuards(leg, suit, side, pose)
  }
  root.add(arms((parent, side, wrist) => sleeve(parent, suit, side, wrist)))
  return root
}
