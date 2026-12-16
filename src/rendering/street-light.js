import * as T from 'three'
import {asset} from '../../assets.js'

// A world-aligned contact field on the horizontal surfaces near ground
// level. Its shadowing falls away above the sidewalk and on vertical faces.
export function streetLight(city,quality) {
  const loader=new T.TextureLoader()
  const loaded={value:0}, maps=[]
  const texture=name=>{
    const map=loader.load(asset(name),()=>{loaded.value++})
    map.userData.managedByDistrict=true
    map.flipY=false
    maps.push(map)
    return map
  }
  const contact=texture(city.city+'-contact')
  const aggregate=quality.texture?texture('aggregate'):null
  if(aggregate){
    aggregate.wrapS=aggregate.wrapT=T.RepeatWrapping
    aggregate.anisotropy=quality.economical?1:4
  }
  function finish(material,road){
    const compile=material.onBeforeCompile
    const id=material.customProgramCacheKey()
    const grit=!!(road&&aggregate)
    material.customProgramCacheKey=()=>id+'-contact-'+grit
    material.onBeforeCompile=function(shader,renderer){
      compile.call(this,shader,renderer)
      shader.uniforms.contactField={value:contact}
      shader.uniforms.fieldReady=loaded
      if(grit)shader.uniforms.aggregateMap={value:aggregate}
      shader.vertexShader='varying vec3 pavingPoint;\n'+shader.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n pavingPoint=(modelMatrix*vec4(transformed,1.)).xyz;')
      shader.fragmentShader=`
        varying vec3 pavingPoint;
        uniform sampler2D contactField;
        uniform float fieldReady;
        ${grit?'uniform sampler2D aggregateMap;':''}
      `+shader.fragmentShader.replace('#include <opaque_fragment>',`
        if(fieldReady>=${maps.length}.0){
          vec2 pavement=pavingPoint.xz*vec2(1.,-1.);
          float foot=1.-smoothstep(-1.48,-.3,pavingPoint.y);
          float occlusion=texture2D(contactField,.5+pavement/192.).r;
          outgoingLight*=mix(1.,occlusion,foot*.91);
          ${grit?`
            vec2 uv=pavement*.205;
            vec3 gravel=texture2D(aggregateMap,uv).rgb-.5;
            float fineDetail=1.-smoothstep(.004,.09,length(fwidth(uv)));
            float grains=dot(gravel.rg,skySun.xz)*.45+gravel.b*.98;
            outgoingLight*=max(.42,1.+grains*fineDetail*(1.-wetAmount*.55));
          `:''}
        }
        #include <opaque_fragment>
      `)
    }
  }
  return {finish,dispose(){for(const map of maps)map.dispose()}}
}

// Low-tier roads use a sky reflection and a rough wet film instead of
// tracing window cells for every road pixel. The paint stays in world space.
export function mobileRoad(material,u) {
  material.customProgramCacheKey=()=>'street-mobile'
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{skySun:u.sun,wetAmount:u.wet,lowSky:u.horizon,micro:u.mist})
    shader.fragmentShader=`
      uniform vec3 skySun,lowSky;
      uniform float wetAmount;
      uniform sampler2D micro;
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 viewDir=normalize(vViewPosition);
      float grazing=1.-saturate(dot(viewDir,normal));
      float worn=texture2D(micro,pavingPoint.xz*.076).r;
      float damp=wetAmount*smoothstep(.12,.87,worn);
      outgoingLight*=.94+worn*.11-damp*.36;
      outgoingLight+=lowSky*grazing*grazing*(.011+.29*damp);
      #include <opaque_fragment>
    `)
  }
}
