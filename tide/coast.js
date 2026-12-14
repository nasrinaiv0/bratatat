import {
  BoxGeometry, Color, CylinderGeometry, DataTexture, IcosahedronGeometry,
  Float32BufferAttribute, Group, InstancedMesh, LinearFilter,
  LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, Object3D, PlaneGeometry,
  RepeatWrapping, Vector3,
} from 'three'
import { vegetation } from './vegetation.js'

// All distances are metres. The same continuous surface drives collision,
// shoreline foam, the depth of the sea, and the tessellated beach.
function ground(x, z) {
  const edge = z + 0.42 * Math.sin(x * 0.54) + 0.25 * Math.sin(x * 1.1)
  const slope = Math.max(0, -edge)
  const dunes = Math.min(12, Math.max(0, Math.abs(x) - 14) + Math.max(0, z - 17))
  return Math.max(-9, 0.123 * edge - slope * slope * 0.022 +
    0.018 * dunes * dunes * Math.max(0, Math.min(1, edge * 0.2)) +
    Math.sin(x * 1.5 + z) * Math.cos(z * 1.6) * 0.027)
}

// Each group of repeated shapes shares geometry and a single draw call.
function batch(scene, geometry, material, shadow = true) {
  const instances = []
  const transform = new Object3D()
  function place(color, x, y, z, w, h, d, yaw = 0, tilt = 0, roll = 0) {
    transform.position.set(x, y, z)
    transform.scale.set(w, h, d)
    transform.rotation.set(tilt, yaw, roll, 'YXZ')
    transform.updateMatrix()
    instances.push([transform.matrix.clone(), new Color(color)])
  }
  place.build = () => {
    if (!instances.length) return
    const mesh = new InstancedMesh(geometry, material, instances.length)
    instances.forEach(([matrix, color], i) => {
      mesh.setMatrixAt(i, matrix)
      mesh.setColorAt(i, color)
    })
    mesh.castShadow = shadow
    mesh.receiveShadow = true
    scene.add(mesh)
    instances.length = 0
  }
  return place
}

// One tile of four independent value-noise channels. The mip chain keeps
// fine grain and highlights stable as the camera approaches the horizon.
function grain(random) {
  const data = new Uint8Array(256 * 256 * 4)
  for (let i = 0; i < data.length; i++) data[i] = random() * 256
  const texture = new DataTexture(data, 256, 256)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.minFilter = LinearMipmapLinearFilter
  texture.magFilter = LinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

function surface(grit, damp, kind, feet) {
  const material = new MeshStandardMaterial({ vertexColors: kind === 'BEACH' || kind === 'CLIFF', roughness: 0.95 })
  // Use a projected noise field for continuous strata across neighbouring
  // rock meshes. On sand, its lower frequencies define rain puddles.
  material.defines = { [kind]: 1 }
  if (feet) material.defines.FOOT_CONTACT = 1
  material.userData.seconds = { value: 0 }
  material.onBeforeCompile = shader => {
    if (feet) shader.uniforms.soles = { value: feet }
    shader.uniforms.shoreTime = material.userData.seconds
    shader.uniforms.grit = { value: grit }
    shader.uniforms.damp = damp
    shader.vertexShader = 'varying vec3 vCoast; varying vec2 grainUV;\n' + shader.vertexShader.replace(
      '#include <project_vertex>', `
        vec4 coastPoint = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          coastPoint = instanceMatrix * coastPoint;
        #endif
        vCoast = (modelMatrix * coastPoint).xyz;
        grainUV = uv;
        #include <project_vertex>`)
    shader.fragmentShader = 'varying vec3 vCoast; varying vec2 grainUV; uniform sampler2D grit; uniform float damp, shoreTime; uniform vec3 soles[2];\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        #ifdef BEACH
          vec2 coord = vCoast.xz;
          vec4 coarse = texture2D(grit,coord * .0038);
          vec4 grains = texture2D(grit,coord * .46);
          vec4 marks = texture2D(grit,coord * vec2(.055,.108));
          float puddle = smoothstep(.61,.7,coarse.b + marks.b * .10) * damp;
          float wet = max(1.-smoothstep(.03,.39,vCoast.y + coarse.r * .14),
                          max(.35 * damp,puddle));
          float streak = sin(coord.y * 31. + coarse.g * 4. + marks.g);
          diffuseColor.rgb *= (.61 + .14 * coarse.r + .44 * grains.r +
            .19 * marks.g + streak * .045) * (1. - .43 * wet);
          if (vCoast.y < 0.) {
            // Two advected, warped wave fields concentrate light on the lagoon floor.
            vec2 path = coord * 4.7 + 1.94 * marks.rg;
            vec2 flow = vec2(.87,-.52)*shoreTime;
            float ca = sin(path.x + sin(path.y + flow.x) + flow.y);
            float cb = cos(path.y + cos(path.x*.73 + flow.y) + flow.x);
            float net = pow(max(0.,1. - abs(ca+cb)*.97),5.);
            float depth = -vCoast.y;
            diffuseColor.rgb *= exp(-depth * vec3(.66,.21,.14)) *
              (1.0 + net * (1.-damp*.72) * smoothstep(.04,.4,depth) * 1.9);
          }
          float relief = .23 * (1.-.92*wet);
        #elif defined(TREETOPS)
          vec2 coord = grainUV * .18;
          vec4 coarse = texture2D(grit,coord * .23);
          vec4 grains = texture2D(grit,coord * 1.31);
          vec4 marks = texture2D(grit,coord * .43);
          float leaf = .21 * grains.r + .31 * marks.g + .48 * coarse.b;
          if (leaf < .34) discard;
          float wet = .27 * damp;
          diffuseColor.rgb *= .24 + 1.6 * smoothstep(.3,.72,leaf);
          float relief = 1.46;
        #elif defined(TIMBER)
          vec2 coord = grainUV;
          vec4 coarse = texture2D(grit,coord * .052);
          coord.y += .02 * coarse.r;
          vec4 grains = texture2D(grit,coord * vec2(.08,.88));
          vec4 marks = texture2D(grit,coord * vec2(.015,.25));
          float wet = max(.7*damp,1.-smoothstep(.0,.47,vCoast.y));
          diffuseColor.rgb *= (.38 + .58*grains.b + .54*marks.r + .08*coarse.g) * (1.-.35*wet);
          float relief = .27;
        #else
          vec2 coord = grainUV * vec2(62.,29.);
          vec4 coarse = texture2D(grit,coord * vec2(.007,.0018));
          vec4 grains = texture2D(grit,coord * .1);
          vec4 marks = texture2D(grit,(coord + coarse.rg * .13) * vec2(.032,.009));
          float wet = max(.55 * damp,1.-smoothstep(.0,.7,vCoast.y));
          float plant = grainUV.y + .26*coarse.r + .21*grains.r + .25*marks.g;
          float canopy = max(smoothstep(.91,1.07,plant),1.-smoothstep(.40,.65,plant));
          diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.028,.084,.025),canopy);
          diffuseColor.rgb *= (.06 + .58*coarse.r + .43*grains.r + .85*marks.g) * (1.-.46*wet);
          float relief = .88;
        #endif
        #ifdef FOOT_CONTACT
          // Continuous world-space contact on sloping sand and uneven planks.
          // Fade each footprint as its own leg lifts clear of the surface.
          vec3 d0 = vCoast-soles[0], d1 = vCoast-soles[1];
          d0.y *= 1.65;
          d1.y *= 1.65;
          float r2 = min(dot(d0,d0),dot(d1,d1));
          diffuseColor.rgb *= 1. - .56*exp(-r2*34.) - .23*exp(-r2*5.);
        #endif
      `).replace('#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, .14, wet);
      `).replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        normal = normalize(normal + mat3(viewMatrix) * vec3(grains.gb - .5,marks.r - .5) * relief);
      `)
  }
  return material
}

function beach(scene, level, sand) {
  const segments = [56,96,132,172,196,220][level]
  const surface = new PlaneGeometry(70, 62, segments, segments)
  surface.rotateX(-Math.PI / 2)
  const positions = surface.attributes.position
  const paints = []
  const shallows = new Color(0x93a7a1)
  const limestone = new Color(0xfad79d)
  const dune = new Color(0x827847)
  const tint = new Color()
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), z = positions.getZ(i)
    const h = ground(x, z)
    positions.setY(i, h)
    const reef = Math.max(0, Math.min(1, -h * 0.53))
    tint.copy(limestone).lerp(shallows, reef)
    const grass = Math.max(0, (h - 1.65) * 0.44 + Math.sin(x * 0.66 + z) * 0.14)
    tint.lerp(dune, Math.min(1, grass))
    paints.push(tint.r, tint.g, tint.b)
  }
  surface.setAttribute('color', new Float32BufferAttribute(paints, 3))
  surface.computeVertexNormals()
  const mesh = new Mesh(surface, sand)
  mesh.receiveShadow = true
  scene.add(mesh)
}

// Fissures run vertically through the limestone. Rings taper at the tide
// line, bulge into overhangs and narrow again around the forested summit.
function karsts(scene, level, rock, forest, random) {
  const islands = [
    [-63,-41,23,28], [-39,-60,12,20], [-20,-53,6,8.2], [57,-47,19,21],
    [31,-55,10,17], [20,-68,7,10], [64,-8,20,24], [-54,-6,22,21],
    [-81,-109,40,52], [-42,-116,25,32], [-22,-128,26,17], [48,-132,28,27],
    [78,-96,43,45], [95,-49,25,44], [-93,-47,32,49],
    [-25,52,23,21], [21,56,26,34], [0,64,20,19],
  ]
  const segments = [22,30,40,48,52,56][level]
  const layers = [12,15,21,25,28,32][level]
  const slate = new Color(0x4b5050)
  const chalk = new Color(0xb0aca4)
  const canopy = new Color(0x335525)
  const tint = new Color()
  for (const [cx, cz, radius, height] of islands) {
    const geo = new PlaneGeometry(1, 1, segments, layers)
    const pos = geo.attributes.position
    const colors = []
    const phase = cx * .8341 + cz * .035
    for (let j = 0; j <= layers; j++) {
      const t = 1 - j / layers
      for (let i = 0; i <= segments; i++) {
        const a = 2 * Math.PI * i / segments
        const theta = phase + a + t * 0.14
        const ridge = Math.sin(theta * 8) * .065 + Math.cos(theta * 19) * .04 +
          Math.sin(theta * 15 + t * 9) * .036 + Math.cos(theta * 4 + t) * .1
        const width = Math.pow(1 - t ** 3, .42) * (.82 + ridge +
          Math.sin(theta * 2) * .12 + Math.sin(t * 6 - .67) * .087 + Math.sin(t * 31) * .015)
        const summit = Math.sin(a * 3 + phase) * .1 + Math.cos(a * 7 - phase) * .04
        const y = (height + 3) * t * (1 + summit * width) - 3
        const x = Math.cos(a) * width * radius + t * height * .14 * Math.sin(phase)
        const z = -Math.sin(a) * width * radius
        pos.setXYZ(j * (segments + 1) + i, x, y, z)
        const trees = t + .11 * Math.cos(theta * 7) + ridge * .4
        const plant = trees > .64 || (trees < .31 && t > .14)
        tint.copy(slate).lerp(chalk, Math.max(0, .24 + ridge * 1.65))
        if (plant) tint.lerp(canopy,.37)
        tint.multiplyScalar(.68 + .40 * random())
        colors.push(tint.r,tint.g,tint.b)
        if (plant && i < segments && j && random() < (level ? .56 - .063 * Math.min(level,4) : .29)) {
          const size = Math.min(radius * .24, .74 + random() * 1.76) * (level ? 1 : 1.28)
          forest(canopy, cx + x, y, cz + z, size, size * .82, size, a)
        }
      }
    }
    // Upper rings converge at the top of each tower.
    geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
    geo.computeVertexNormals()
    const mesh = new Mesh(geo, rock)
    mesh.position.set(cx, 0, cz)
    scene.add(mesh)
  }
}

function infrastructure(scene, level, obstacle, random, timberPaint) {
  const boards = batch(scene, new BoxGeometry(), timberPaint)
  const frame = batch(scene, new BoxGeometry(), new MeshStandardMaterial({ roughness: .44, metalness: .38 }))
  const posts = batch(scene, new CylinderGeometry(.5,.5,1,10), timberPaint)
  const light = batch(scene, new BoxGeometry(), new MeshStandardMaterial({
    emissive: 0x17dbf5, emissiveIntensity: 1.9,
  }), false)
  const timber = [0x8c6749, 0x846349, 0xa0815d, 0x926a50, 0x7c5a40]
  const dark = 0x283439, red = 0xb0242b, cream = 0xe1d7b9
  const wood = () => timber[Math.floor(random() * timber.length)]
  const pierEnd = -11, pierLength = 16.6
  obstacle(7, .53, -2.7, 3.2, .27, pierLength)
  for (let i = 0; i < 50; i++) {
    const z = pierEnd + pierLength * (i + .5) / 50
    boards(wood(), 7, .73, z, 3.17 + random() * .08, .14, .32, (random() - .5) * .006)
    for (const s of [-1,1]) {
      if (level > 0) frame(dark, 7 + s * 1.29, .801, z, .035, .004, .034)
      if (level > 1) boards(0x725539,7 + s * random(), .801, z + random() * .12, .82, .003, .009)
    }
  }
  for (const side of [-1,1]) {
    const x = 7 + side * 1.51
    boards(0x61412f, x, .49, -2.7, .20, .24, pierLength)
    for (let i = 0; i < 7; i++) {
      const z = pierEnd + .21 + i * 2.6
      const base = ground(x,z) - .15
      posts(0x614535, x, (1.44 + base) / 2, z, .285, 1.44 - base, .285)
      posts(dark, x, 1.39, z, .32, .17, .32)
      posts(dark, x, .22, z, .32, .25, .32)
      obstacle(x, base, z, .29, 1.45 - base, .29)
      if (!(i % 2)) light(0xd3ffff,x,1.48,z,.18,.04,.18)
      for (let j = 0; j < 3; j++) posts(0xa08763, x, 1.1 + j * .049, z, .32, .04, .32)
    }
  }

  // Sealed cargo containers sit at two distinct traversal heights.
  function cargo(x, z, width, h, paint) {
    const base = ground(x,z)
    const depth = h
    obstacle(x, base - .16, z, width, h + .16, depth)
    frame(paint, x, base + h / 2 - .08, z, width - .07, h + .10, depth - .07)
    for (const s of [-1,1]) {
      const front = z + s * (depth / 2 - .014)
      frame(dark,x,base + h * .52,front,width * .78,h * .67,.031)
      frame(paint,x,base + h * .51,front + s * .016,width * .71,h * .58,.02)
      frame(cream,x,base + h * .54,front + s * .029, width * .21,.077,.02)
      for (const edge of [-1,1]) {
        frame(dark,x + s * (width / 2 - .057),base + h / 2,z + edge * (depth / 2 - .058),
          .12,h,.12)
        frame(dark,x,base + (edge > 0 ? h - .047 : .03),front,width,.094,.04)
      }
      frame(dark,x + s * width * .28,base + h - .035,z,.105,.073,depth)
    }
  }
  cargo(-5.5,6.4,1.84,.85,red)
  cargo(-8,8,1.75,1.45,0xe6a041)
  cargo(-6.1,11.7,1.94,.86,0x657988)
  cargo(11.65,12,1.75,1.45,red)
  cargo(13.9,12.35,1.92,.81,cream)

  // Modular island research station, with louvres, beacon and rooftop mast.
  const x = -12.5, z = 15, base = ground(x,z), roof = base + 3.9
  obstacle(x,base - 1,z,7.45,5.01,6.45)
  frame(0x5c6767,x,base + 1.25,z,7,5.10,6)
  frame(dark,x,roof,z,7.45,.24,6.45)
  frame(cream,x,roof - .43,z,7.16,.59,6.16)
  frame(dark,x,roof - 1.43,z,7.1,1.45,6.1)
  for (const s of [-1,1]) {
    for (let i = -2; i <= 2; i++) {
      frame(0x295666,x + s * 3.56,roof - 1.37,z + i * 1.05,.04,1,1)
      frame(0x295666,x + i * 1.22,roof - 1.37,z + s * 3.06,1.16,1,.04)
      frame(cream,x + s * 3.51,roof - 2.55,z + i * 1.05,.11,.76,.98)
    }
    for (const k of [-1,1]) {
      frame(red,x + s * 3.42,base + 1.83,z + k * 2.92,.55,4.3,.55)
      light(0xffffff,x + s * 3.71,roof - .95,z + k * 2.92,.04,1.43,.12)
    }
    light(0xffffff,x,roof - .38,z + s * 3.09,5.68,.031,.03)
  }
  for (let i = 0; i < 9; i++) frame(dark,x,base + .56 + i * .115,z - 3.05,3,.07,.22,.0,.32)
  frame(dark,x - 1,roof + .33,z,3,.54,2)
  posts(cream,x - 1,roof + 2.8,z,.105,5.6,.105)
  for (let i = 0; i < 4; i++) frame(dark,x - 1,roof + 3.5 + i * .44,z,2 - i * .32,.064,.064)
  light(0xffffff,x - 1,roof + 5.6,z,.15,.21,.15)
  for (let i = 0; i < 19; i++) {
    const px = 7 + .43 * Math.sin(i * .25), pz = 6 + i * .74
    for (let j = -1; j <= 1; j++) {
      const tile = px + j * .77
      boards(0xc1ae91,tile,ground(tile,pz) - .05,pz,.74,.133,.703,random() * .05,-.12)
    }
  }
  for (const group of [boards,frame,posts,light]) group.build()
}

export function createCoast(scene, level) {
  let seed = 1869
  function random() {
    seed = (1664525 * seed + 1013904223) >>> 0
    return seed / 4294967296
  }
  const island = new Group()
  scene.add(island)
  const boxes = []
  function obstacle(x, y, z, w, h, d) {
    boxes.push({ minX: x - w/2, minY: y, minZ: z - d/2, maxX: x + w/2, maxY: y+h, maxZ: z+d/2 })
  }
  const grit = grain(random), damp = { value: 0 }
  const feet = [new Vector3(0,-100,0), new Vector3(0,-100,0)]
  const sand = surface(grit,damp,'BEACH',feet), cliff = surface(grit,damp,'CLIFF')
  const canopy = surface(grit,damp,'TREETOPS')
  sand.addEventListener('dispose', () => grit.dispose())
  beach(island,level,sand)
  const crown = batch(island,new IcosahedronGeometry(1),canopy,false)
  karsts(island,level,cliff,crown,random)
  crown.build()
  seed = 888
  infrastructure(island,level,obstacle,random,surface(grit,damp,'TIMBER',feet))
  seed = 23897
  // Extreme and Cinematic both use the most detailed palm and ground cover meshes.
  const wind = vegetation(island,Math.min(level,4),ground,obstacle,batch,random,canopy)
  return {
    ground, boxes,
    update(dt,time,rain,player) {
      for (let i=0;i<2;i++) {
        if (player?.grounded) feet[i].copy(player.feet[i])
        else feet[i].y = -100
      }
      sand.userData.seconds.value = time
      const drying = rain > damp.value ? .48 : .12
      damp.value += (rain - damp.value) * (1 - Math.exp(-drying * dt))
      wind(time,rain)
    },
  }
}
