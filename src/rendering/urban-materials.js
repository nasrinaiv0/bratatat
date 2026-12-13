import * as T from 'three'
import {radiance,environmentGLSL} from './radiance.js'

// Glossy panels use parallax from world position, the same sun direction as
// the sky and a cheap distant skyline. Rain adds surface ripples and wet sheen.
function reflections(material,u,glass,water,lighting,rich){
 const bind=shader=>{
  const sea=water||glass
  Object.assign(shader.uniforms,{
    ...lighting.uniforms,
    skyTop:u.top,skyLow:u.horizon,skySun:u.sun,skyBeam:u.beam,
    wetAmount:u.wet,cloudMap:u.mist,urbanTime:u.time,nightAmount:u.night
  })
  shader.vertexShader='varying vec3 zonePosition;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   zonePosition=(modelMatrix*vec4(transformed,1.)).xyz;
  `)
  shader.fragmentShader=`
   varying vec3 zonePosition;
   uniform vec3 skyTop,skyLow,skySun,skyBeam;
   uniform sampler2D cloudMap;
   ${rich?`uniform sampler2D districtDay,districtNight;
    uniform float probeMix;`:''}
   uniform float wetAmount,nightAmount,urbanTime;
  `+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 v=normalize(zonePosition-cameraPosition);
    vec3 n=normalize(inverseTransformDirection(normal,viewMatrix));
    vec2 p=zonePosition.xz;
    float roughPatch=texture2D(cloudMap,p*.032).r;
    ${water?`float wave=sin(p.x*6.1+urbanTime*1.16)*.038+cos(p.y*1.79+urbanTime*1.6)*.022;
       n=normalize(n+vec3(wave,.0,roughPatch*.057));`:''}
    vec3 r=reflect(v,n);
    float sunlit=max(0.,dot(r,skySun));
    vec3 world=mix(skyLow,skyTop,smoothstep(.02,.65,r.y));
    float fresnel=pow(1.-max(.0,dot(n,-v)),3.);
    float cloud=texture2D(cloudMap,r.xz*.17/(.12+abs(r.y))+urbanTime*.0003).r;
    world=mix(world,skyLow,cloud*.38);
    world+=skyBeam*pow(sunlit,86.)*.67;
    float a=atan(r.z,r.x)+dot(zonePosition,vec3(.017,.005,.012));
    float strip=floor(a*5.)/5.;
    float height=texture2D(cloudMap,vec2(strip*.31,.15)).x*.5;
    float low=1.-smoothstep(height-.04,height+.028,r.y);
    float lights=step(.72,texture2D(cloudMap,vec2(floor(a*112.)/128.,floor(r.y*122.)/128.)).x);
    lights*=smoothstep(.085,.17,fract(a*112.))*smoothstep(.17,.27,fract(r.y*122.));
    vec3 city=skyLow*.16+vec3(1.,.64,.22)*lights*nightAmount*.17;
    world=mix(world,city,low*.9);
    ${rich?environmentGLSL:''}
    ${sea?`outgoingLight=mix(outgoingLight,world,${water?'.43+fresnel*.42':'.44+fresnel*.42'});`:`
      float fine=texture2D(cloudMap,zonePosition.xz*.14).r;
      float poolArea=smoothstep(.39,.79,roughPatch+wetAmount*.22+fine*.086);
      outgoingLight*=1.-wetAmount*.58;
      outgoingLight+=world*(.016+fresnel*.05+wetAmount*(.086+fresnel*.79)*poolArea);
      outgoingLight+=vec3(.24,.26,.28)*pow(sunlit,135.)*poolArea*.38;
    `}
    #include <opaque_fragment>
  `)
 }
 material.onBeforeCompile=bind
 material.customProgramCacheKey=()=>(water?'br-pool':glass?'br-glass':'br-road')+(rich?'ibl':'')
}
export function cityMaterials(weather,quality,city){
 const lighting=radiance(city,quality)
 const luminous=new Set(),memo=new WeakMap()
 function decorate(obj,layer){
   const original=obj.material
   let mat=memo.get(original)
   if(!mat){
     const kind=original.name
     const glass=kind==='Glass',water=kind==='Water',road=kind==='Asphalt'
     const glow=['Neon','Window','Light'].includes(kind)
     if(glow){
       mat=new T.MeshBasicMaterial({vertexColors:true})
       mat.name=kind
       luminous.add(mat)
       mat.addEventListener('dispose',()=>luminous.delete(mat))
     }else if(quality.economical&&!water){
       mat=new T.MeshPhongMaterial({vertexColors:true,map:original.map,shininess:glass?63:19,specular:glass?0x7883a9:0x20202a})
       mat.name=kind
       if(original.normalMap)original.normalMap.dispose()
       if(original.roughnessMap)original.roughnessMap.dispose()
     }else {
       mat=original
       if(road){
         mat.normalScale.setScalar(.46)
         mat.roughness=.93
         mat.metalness=.48
         mat.aoMapIntensity=.64
       }
     }
     if(glass||water||road)reflections(mat,weather.u,glass,water,lighting,!quality.economical)
     if(kind==='Stone'&&layer!=='skyline')lighting.plaster(mat)
     mat.side=THREE_SIDE(kind)
     if(mat!==original)original.dispose()
     memo.set(original,mat)
   }
   obj.material=mat
   obj.castShadow=layer!=='streets'&&layer!=='skyline'&&!luminous.has(mat)&&mat.name!=='Water'
   obj.receiveShadow=!luminous.has(mat)
   weather.dirty()
 }
 function update(t){
   lighting.update(t)
   for(const mat of luminous){
    const light=weather.u.night.value
    if(mat.name==='Window')mat.color.setScalar(.27+light*.96)
    else mat.color.setScalar(.79+.39*light)
   }
 }
 return {decorate,update,lighting,clear(){lighting.dispose();luminous.clear()}}
}
function THREE_SIDE(key){return key==='Asphalt'||key==='Water'?T.DoubleSide:T.FrontSide}

export function signs(urban){
 const rows=urban.signs
 const atlas=document.createElement('canvas')
 atlas.width=2048;atlas.height=2**Math.ceil(Math.log2(Math.max(256,Math.ceil(rows.length/4)*128)))
 const c=atlas.getContext('2d')
 const positions=[],uv=[]
 rows.forEach(([name,sub,x,z,y,w,h,angle,bg,fg],index)=>{
   const bx=index%4*512,by=Math.floor(index/4)*128
   c.save();c.translate(bx,by)
   c.fillStyle='#'+bg;c.fillRect(0,0,512,128)
   c.textAlign='center';c.textBaseline='middle'
   c.fillStyle='#'+fg
   c.font='italic 900 65px "Exo 2",sans-serif';c.fillText(name,256,sub?47:66,483)
   if(sub){
      c.font='800 25px sans-serif'
      c.fillStyle='#fff';c.fillText(sub.split('').join('  '),256,99,486)
   }
   c.restore()
   for(const [a,b] of [[0,0],[1,0],[1,1],[1,1],[0,1],[0,0]]){
    const dx=(a-.5)*w
    positions.push(x+dx*Math.cos(angle),y+(b-.5)*h,-z-dx*Math.sin(angle))
    uv.push((bx+a*508+2)/atlas.width,1-(by+2+(1-b)*124)/atlas.height)
   }
 })
 const texture=new T.CanvasTexture(atlas)
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 return new T.Mesh(geo,new T.MeshBasicMaterial({map:texture}))
}
