import * as T from 'three'
import {facadeGLSL} from './facades.js'

// World-space relief shared with the district towers. This shader also works
// on the irregular, angled footprints of the older city maps.
export function clad(mat,climate,quality){
  const u=climate.u
  const rich=!quality.economical
  mat.customProgramCacheKey=()=>rich?'shore-glazed':'shore-mobile'
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{skyTint:u.top,haze:u.horizon,dusk:u.night,moisture:u.wet})
    shader.vertexShader='varying vec3 zone;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        zone=(modelMatrix*vec4(transformed,1.)).xyz;`)
    shader.fragmentShader=`varying vec3 zone;
      uniform vec3 skyTint,haze;
      uniform float dusk,moisture;
      ${facadeGLSL}
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 wallN=normalize(inverseTransformDirection(normal,viewMatrix));
        if(abs(wallN.y)<.55){
          vec3 sight=normalize(zone-cameraPosition);
          vec3 direction=reflect(sight,wallN);
          float rim=pow(1.-clamp(dot(-sight,wallN),0.,1.),4.);
          float rise=smoothstep(-.08,.57,direction.y);
          vec3 spec=mix(haze*.43,skyTint,rise)*(.64+.28*moisture);
          float highRise=step(.61,vColor.b)*step(vColor.r,vColor.b*.86);
          ${rich?`
          outgoingLight=room(zone,wallN,sight,spec,outgoingLight,rim,dusk,highRise);
          `:`
          vec2 uv=elevation(zone,wallN)/vec2(1.86,3.56);
          vec3 glass=mix(outgoingLight*.16,spec,.39+rim*.57);
          glass+=vec3(.57,.41,.26)*dusk*step(.77,seedRoom(floor(uv)));
          outgoingLight=mix(outgoingLight,glass,reveal(fract(uv),vec2(.105,.15)));
          `}
        }
        #include <opaque_fragment>`)
  }
}

// Two continuous coastal ridges. Cylindrical sampling closes the seam,
// and valleys open down to the shoreline in front of the second ridge.
export function headlands(simple){
  const n=simple?176:440, rows=simple?4:10
  const vert=[],idx=[],color=[]
  const {sin,cos}=Math
  const stone=new T.Color(0x576663),forest=new T.Color(0x253f37)
  for(let layer=0;layer<2;layer++){
    for(let i=0;i<n;i++){
      const a=i*Math.PI*2/n,phase=layer*8.47
      for(let j=0;j<=rows;j++){
        const t=j/rows
        const x=a+.011*sin(t*12+a*46)+.015*cos(phase+t*3+a*19)
        let relief=0
        for(let k=0;k<6;k++)relief+=Math.sin(x*(6*2**k+1)+phase+k*7.67+t*3)/(1.75**k)
        const hill=21+sin(x*3+phase)*17+cos(x*5-phase)*10+relief*9+layer*29
        const z=Math.max(1,hill)
        const rad=161+layer*68+z*(.2+t*.77)+sin(x*10)*10+cos(a*39)*4
        const y=-12+z*Math.pow(t,.71)
        vert.push(rad*sin(a),y,rad*cos(a))
        const green=forest.clone().lerp(stone,.33+.29*sin(a*137+phase+t*4)+.23*t)
        color.push(green.r,green.g,green.b)
        if(j===rows)continue
        const p=(layer*n+i)*(rows+1)+j,q=(layer*n+(i+1)%n)*(rows+1)+j
        idx.push(p,p+1,q,q,p+1,q+1)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vert,3))
  g.setAttribute('color',new T.Float32BufferAttribute(color,3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
}
