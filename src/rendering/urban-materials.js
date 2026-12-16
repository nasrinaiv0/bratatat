import {streetLight,mobileRoad} from './street-light.js'
import {cloudField} from './clouds.js'
import {abrasion} from './paint.js'
import {facadeGLSL,plasterFinish} from './facades.js'
import {projectWater} from './planar.js'
import {rainGLSL} from './hydro.js'
import * as T from 'three'
import {radiance,environmentGLSL} from './radiance.js'

// Glossy panels use parallax from world position, the same sun direction as
// the sky and a cheap distant skyline. Rain adds surface ripples and wet sheen.
function reflections(material,u,glass,water,lighting,rich,mirror){
 const shop=material.name==='Showroom',slab=material.name==='CityWall',tower=material.name==='Curtain'
 const bind=shader=>{
  const sea=water||glass
  Object.assign(shader.uniforms,{
    ...lighting.uniforms,...mirror.uniforms,rainfall:u.rainfall,
    frontOffset:u.frontOffset,cloudTier:u.cloudTier,cloudCover:u.cloudCover,
    skyTop:u.top,skyLow:u.horizon,skySun:u.sun,skyBeam:u.beam,
    wetAmount:u.wet,cloudMap:u.mist,urbanTime:u.time,nightAmount:u.night
  })
  shader.vertexShader='varying vec3 zonePosition;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   zonePosition=(modelMatrix*vec4(transformed,1.)).xyz;
  `)
  shader.fragmentShader=`
   ${!glass&&!water?abrasion:''}
   ${cloudField}
   varying vec3 zonePosition;
   uniform vec3 skyTop,skyLow,skySun,skyBeam;
   uniform sampler2D cloudMap;
   ${rich?`uniform sampler2D districtDay,districtNight;
    uniform float probeMix;`:''}
   uniform float wetAmount,nightAmount,urbanTime,rainfall;
   ${rich?rainGLSL+projectWater:''}
   ${glass?facadeGLSL:''}
  `+shader.fragmentShader.replace('#include <color_fragment>',!glass&&!water?`
    #include <color_fragment>
    float stripe=smoothstep(.184,.326,vColor.g);
    float pigment=coverage(zonePosition.xz,cloudMap);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.071,.076,.081),stripe*(1.-pigment));
   `:'#include <color_fragment>').replace('#include <opaque_fragment>',`
    vec3 v=normalize(zonePosition-cameraPosition);
    vec3 n=normalize(inverseTransformDirection(normal,viewMatrix));
    vec2 p=zonePosition.xz;
    float roughPatch=texture2D(cloudMap,p*.032).r;
    ${rich&&!glass?`
      if(rainfall>.01&&distance(cameraPosition,zonePosition)<28.){
         vec2 flow=impacts(p*2.79,urbanTime,rainfall);
         n=normalize(n+vec3(flow.x,.0,flow.y)*.137);
      }
      `:glass?`
      vec2 uvPane=vec2(dot(zonePosition.xz,vec2(.15)),zonePosition.y);
      float streak=texture2D(cloudMap,uvPane*vec2(1.17,.024)+vec2(0.,urbanTime*.023)).r;
      n=normalize(n+rainfall*vec3(.027,.043,.028)*smoothstep(.58,.93,streak));
      `:''}
    ${glass?`
       vec2 bay=floor(elevation(zonePosition,n)/vec2(1.82,3.54));
       float flaw=seedRoom(bay)*.018-.009;
       n=normalize(n+vec3(flaw,.002+flaw*.42,flaw));
    `:''}
    vec3 r=reflect(v,n);
    float sunlit=max(0.,dot(r,skySun));
    vec3 world=mix(skyLow,skyTop,smoothstep(.02,.65,r.y));
    float fresnel=pow(1.-max(.0,dot(n,-v)),3.);
    float cloud=cloudTier>=2.?bankMask(cloudMap,zonePosition,r):
        texture2D(cloudMap,bankPoint(zonePosition,r)/128.).r;
    float transmittance=cloudTransmission(cloudMap,zonePosition,skySun,nightAmount);
    outgoingLight-=(1.-transmittance)*(reflectedLight.directDiffuse+reflectedLight.directSpecular);
    world=mix(world,skyLow,cloud*.38);
    world+=skyBeam*pow(sunlit,86.)*.67*transmittance;
    float a=atan(r.z,r.x)+dot(zonePosition,vec3(.017,.005,.012));
    float strip=floor(a*5.)/5.;
    float height=texture2D(cloudMap,vec2(strip*.31,.15)).x*.5;
    float low=1.-smoothstep(height-.04,height+.028,r.y);
    float lights=step(.72,texture2D(cloudMap,vec2(floor(a*112.)/128.,floor(r.y*122.)/128.)).x);
    lights*=smoothstep(.085,.17,fract(a*112.))*smoothstep(.17,.27,fract(r.y*122.));
    vec3 city=skyLow*.16+vec3(1.,.64,.22)*lights*nightAmount*.17;
    world=mix(world,city,low*.9);
    ${rich?environmentGLSL:''}
    ${shop?`
      outgoingLight=mix(outgoingLight*.66,world,.49+fresnel*.47);
      diffuseColor.a=clamp(.22+fresnel*.51+smoothstep(22.,46.,distance(zonePosition,cameraPosition))*.67,.31,1.);
    `:glass?`
      float vertical=1.-smoothstep(.15,.44,abs(n.y));
      vec3 occupied=room(zonePosition,n,v,world,outgoingLight,fresnel,nightAmount,${slab?'0.':'1.'});
      outgoingLight=mix(outgoingLight,occupied,vertical);
    `:sea?`outgoingLight=mix(outgoingLight,world,.43+fresnel*.42);`:`
      float fine=texture2D(cloudMap,zonePosition.xz*.14).r;
      ${rich?`
        // Two tyre paths in each near lane. Break continuity with wear,
        // aggregate and the occasional oxidised seam rather than a decal.
        vec2 across=abs(p);
        vec2 lane=abs(mod(across+1.71,3.42)-1.71);
        vec2 marks=1.-smoothstep(vec2(.077),vec2(.29),abs(lane-.912));
        float grooves=max(marks.x*(1.-smoothstep(5.9,7.0,across.x)),
                          marks.y*(1.-smoothstep(5.9,7.0,across.y)));
        float speckle=texture2D(cloudMap,p*1.18).r;
        float tar=texture2D(cloudMap,p*.023+vec2(.4,.1)).r;
        float patched=smoothstep(.32,.79,tar);
        float aggregate=texture2D(map,vMapUv*2.93).r;
        float close=1.-smoothstep(12.,38.,distance(zonePosition,cameraPosition));
        outgoingLight*=.997+.22*(speckle-.5)+.51*(aggregate-.52)*close;
        outgoingLight*=1.-grooves*(.052+fine*.142)*(.62+patched*.59)-patched*.094;
        outgoingLight=mix(outgoingLight,outgoingLight*vec3(.72,.64,.58),smoothstep(.62,.892,fine)*.47);
      `:''}
      float poolArea=smoothstep(.62,.86,roughPatch+wetAmount*.29+fine*.16);
      ${rich?`
        if(wetAmount>.08){
          vec2 smear=n.xz*.084+vec2(.007,.014)*(fine-.5);
          vec3 reflectedScene=planarColor(world,zonePosition,smear);
          if(cloudTier>=3.&&mirrorStrength>.1){
            // Thin films scatter the image more than deeper still puddles.
            vec2 spread=vec2(.0007,.003+.016*(1.-poolArea)+.003*rainfall);
            reflectedScene=.5*reflectedScene+.25*(
              planarColor(world,zonePosition,smear-spread)+planarColor(world,zonePosition,smear+spread));
          }
          world=reflectedScene;
        }
      `:''}
      outgoingLight*=1.-wetAmount*(.39+.26*poolArea);
      outgoingLight+=world*(.011+fresnel*.019+wetAmount*(.056+fresnel*.78)*poolArea);
      outgoingLight+=vec3(.24,.26,.28)*pow(sunlit,135.)*poolArea*.38*transmittance;
    `}
    #include <opaque_fragment>
  `)
 }
 material.onBeforeCompile=bind
 material.customProgramCacheKey=()=>'district-'+material.name+(rich?'ibl':'')
}
// These surfaces have entirely opaque silhouettes. Avoid binding albedo
// to the renderer's persistent shadow material and retaining a retired map.
function opaqueDepth(renderer,object,camera,shadowCamera,geometry,depthMaterial){
 depthMaterial.map=null
}

// Restrict sag to the span below the porcelain insulators. Every end is
// stationary at z=7.91 m in the Blender master, including in a gust.
function cableWind(mat,u){
 mat.customProgramCacheKey=()=>'line-'+mat.type
 mat.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{gust:u.wind,seconds:u.time})
   s.vertexShader='uniform float gust,seconds;\n'+s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     float freeSpan=clamp(7.892-position.y,0.,.57);
     transformed.x+=freeSpan*gust*(.133*sin(seconds*1.71+position.z*.102)+.038*cos(seconds*3.56));
   `)
 }
 return mat
}

export function cityMaterials(weather,quality,city,mirror){
 const lighting=radiance(city,quality)
 const ground=streetLight(city,quality)
 const luminous=new Set(),memo=new WeakMap()
 function decorate(obj,layer){
   const original=obj.material
   let mat=memo.get(original)
   if(!mat){
     const kind=original.name
     const glass=['Glass','Showroom','Curtain','CityWall'].includes(kind),water=kind==='Water',road=kind==='Asphalt'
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
     if(kind==='Cable'&&!quality.economical)cableWind(mat,weather.u)
     if(kind==='Showroom'){
       mat=new T.MeshPhongMaterial({name:kind,transparent:true,opacity:.43,depthWrite:false,vertexColors:true,side:T.FrontSide,shininess:97})
       original.dispose()
     }
     if(road&&quality.economical)mobileRoad(mat,weather.u)
     else if(glass||water||road)reflections(mat,weather.u,glass,water,lighting,!quality.economical,mirror)
     if(kind==='Stone'&&layer!=='skyline'){
       lighting.plaster(mat)
       plasterFinish(mat,weather,!quality.economical)
     }
     if(road||kind==='Stone'&&layer!=='skyline')ground.finish(mat,road)
     mat.side=THREE_SIDE(kind)
     if(mat!==original)original.dispose()
     memo.set(original,mat)
   }
   if(layer==='plaza'&&mat.name==='Water')obj.visible=false
   obj.material=mat
   obj.castShadow=layer!=='streets'&&layer!=='skyline'&&!luminous.has(mat)&&mat.name!=='Water'&&mat.name!=='Showroom'
   obj.receiveShadow=!luminous.has(mat)
   if(mat.name==='Cable'&&!quality.economical){
     const depth=cableWind(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}),weather.u)
     obj.customDepthMaterial=depth
     mat.addEventListener('dispose',()=>depth.dispose())
   }
   if(obj.castShadow&&!mat.alphaTest)obj.onBeforeShadow=opaqueDepth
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
 return {decorate,update,lighting,clear(){ground.dispose();lighting.dispose();luminous.clear()}}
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
