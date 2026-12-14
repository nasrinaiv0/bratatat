import * as T from 'three'
import {environmentGLSL} from './radiance.js'

// Keep the material ID through geometry merging. Flat per-face attributes
// let a single instanced batch shade glass, lacquer, tires and steel.
const codes=['Stone','Paint','AutoGlass','Rubber','Metal','Lens','Bark','Leaves','Light','Enamel']
export function markSurface(g,material){
  const code=Math.max(0,codes.indexOf(material.name))
  g.setAttribute('finishID',new T.Uint8BufferAttribute(new Uint8Array(g.attributes.position.count).fill(code),1))
  return g
}

export function objectSkin(lighting,quality,type,probe=null){
 const u=lighting.u
 const rich=!quality.economical
 const car=type==='fleet'
 const reflected=rich&&car&&probe
 const material=rich?new T.MeshStandardMaterial({roughness:.75}):new T.MeshLambertMaterial()
 material.vertexColors=true
 material.side=T.DoubleSide
 material.customProgramCacheKey=()=>type+(rich?'-rich':'-mobile')+(reflected?'-probe':'')
 material.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{moist:u.wet,dusk:u.night,wearNoise:u.mist,solarDir:u.sun,solarTint:u.beam,
       skyTint:u.top,horizonTint:u.horizon,seconds:u.time,nightAmount:u.night,...probe?.uniforms})
   const vary='varying vec2 bladeUV;varying float kind;varying vec3 zonePosition,localPt;varying float variance;\n'
   s.vertexShader=vary+'attribute float finishID;\n'+s.vertexShader.replace('#include <project_vertex>',`
     #include <project_vertex>
     kind=finishID;bladeUV=uv;
     localPt=position;
     zonePosition=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
     variance=fract(sin(dot(instanceMatrix[3].xz,vec2(.331,7.113))+3.7)*462.8);`)
   s.fragmentShader=vary+`
      uniform float moist,dusk,seconds,nightAmount;
      uniform vec3 solarDir,solarTint,skyTint,horizonTint;
      uniform sampler2D wearNoise;
      ${reflected?'uniform sampler2D districtDay,districtNight;uniform float probeMix;':''}
      float isPart(float id){return 1.-step(.25,abs(kind-id));}
   `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float paint=isPart(1.),glass=isPart(2.),tire=isPart(3.),trim=isPart(4.),lens=isPart(5.);
      float trunk=isPart(6.),green=isPart(7.),led=isPart(8.);
      vec2 face=vec2(localPt.x+localPt.z*.77,localPt.y+.11*localPt.z);
      float grit=texture2D(wearNoise,face*.24).r;
      float sediment=1.-smoothstep(.11,.69+.23*grit,localPt.y);
      float dirt=sediment*(.25+grit*.72);
      float grain=texture2D(wearNoise,face*vec2(.79,.19)).r;
      float grain2=texture2D(wearNoise,face*vec2(2.71,2.12)).r;
      float grime=dirt*(1.-.71*moist);
      ${car?`
        // Tire spray leaves warm grey road film low on the body.
        diffuseColor.rgb*=1.-.16*moist-.092*grain;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.143,.099,.069),.29*grime*(1.-tire));
        diffuseColor.rgb*=1.-.41*sediment*(1.-tire);
        float splatter=smoothstep(.63,.792,grain2*.62+grit*.38);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.111,.071,.04),grime*splatter*.65);
        diffuseColor.rgb*=1.-.077*tire*grain;
        diffuseColor.rgb*=1.-glass*.78;
        float panelShine=clamp(localPt.y*1.48-.33,0.,1.);
        diffuseColor.rgb*=1.-paint*(1.-panelShine)*.255;
        // Fine metallic flakes fade under minification.
        float flake=smoothstep(.73,.88,grain2)*smoothstep(.63,.82,grain);
        diffuseColor.rgb+=vec3(.062)*flake*paint*panelShine;
      `:`
        ${rich?`
        if(green>.5&&bladeUV.x>5.){
          vec2 q=vec2(abs(fract(bladeUV.x)-.5),bladeUV.y);
          float aa=min(1.,length(fwidth(q)));
          float rib=1.-smoothstep(.004,.018+aa,q.x);
          float secondary=1.-smoothstep(.008,.073+aa,abs(fract(8.41*q.y-q.x*2.81)-.5));
          float veins=(rib+.49*secondary)*(1.-smoothstep(.02,.24,aa));
          diffuseColor.rgb*=.69+.42*q.y+.36*veins;
          diffuseColor.rgb+=vec3(.024,.038,.006)*veins;
        }`:''}
        float bark=texture2D(wearNoise,face*vec2(2.18,.128)).r;
        float striation=texture2D(wearNoise,face*vec2(4.762,.46)+grain*.037).r;
        float cork=smoothstep(.26,.84,striation*.44+bark*.27+grain2*.29);
        float lichen=smoothstep(.56,.79,grain2*.67+grit*.33);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.76+.47*variance,1.09-.16*variance,.83+.12*variance),green);
        diffuseColor.rgb*=1.-.26*moist-.31*dirt-.21*green*(1.-grain);
        diffuseColor.rgb*=1.+trunk*(.43*bark+.63*cork+.217*grain2-.65);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.046,.097,.026),trunk*(dirt*.31+lichen*.279));
      `}
   `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=.77-.52*paint-.64*glass-.38*trim-.57*lens-.26*green+.08*trunk;
      roughnessFactor=clamp(roughnessFactor+grime*.117+.096*(grain-.5)-moist*.18,.076,.94);
   `).replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      metalnessFactor=(.32*paint+.69*trim+.14*lens)*(1.-grime*.59);
   `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      ${rich?`
      vec2 scratchUV=face*vec2(.11,1.64);
      float scratches=smoothstep(.855,.98,texture2D(wearNoise,scratchUV).r);
      float paths=smoothstep(.73,.91,texture2D(wearNoise,face*vec2(1.31,.073)+vec2(.0,seconds*.029)).r);
      normal=normalize(normal+vec3(.54,.37,.23)*((grain-.5)*(.012+.51*trunk+.088*tire)+moist*paths*.07));
      normal=normalize(normal+vec3(-.48,.25,.36)*trunk*(grain2-.5)*.76);
      diffuseColor.rgb+=paint*scratches*vec3(.049);
      `:''}
   `).replace('#include <opaque_fragment>',`
      vec3 n=normalize(inverseTransformDirection(normal,viewMatrix));
      vec3 eyeRay=normalize(zonePosition-cameraPosition);
      vec3 r=reflect(eyeRay,n);
      float rim=pow(1.-clamp(-dot(eyeRay,n),0.,1.),4.);
      vec3 world=mix(horizonTint*.58,skyTint,smoothstep(.01,.6,r.y))*smoothstep(-.37,.09,r.y);
      ${reflected?environmentGLSL:''}
      float spec=pow(max(0.,dot(r,solarDir)),141.)*(1.-dusk);
      float shiny=paint*.176+glass*.748+trim*.32+lens*.34+moist*.077;
      outgoingLight=mix(outgoingLight,world,clamp(shiny*(.53+.64*rim),0.,.89));
      outgoingLight+=solarTint*shiny*spec*.94;
      float edge=1.-smoothstep(0.,.029,abs(localPt.y-.34));
      outgoingLight+=trim*edge*vec3(.031,.026,.023);
      outgoingLight+=led*diffuseColor.rgb*(.48+dusk*1.53);
      ${car?`
        // Clear coat retains a sharp highlight over the base paint.
        float coat=pow(max(dot(r,solarDir),0.),772.)*(1.-dusk);
        outgoingLight+=solarTint*coat*paint*(.39+moist*.52);
        vec3 clear=world*(.057+.236*rim)*paint;
        outgoingLight+=clear*panelShine*(.91+.53*moist);
        outgoingLight*=1.-glass*(1.-rim)*.19;
        outgoingLight+=trim*vec3(.063,.068,.076)*pow(1.-abs(n.y),5.);
        outgoingLight+=led*diffuseColor.rgb*(.37+dusk*.56);
        outgoingLight+=lens*diffuseColor.rgb*(.25+dusk*.44);
      `:`
        float through=pow(max(0.,dot(eyeRay,solarDir)),3.);
        outgoingLight+=green*diffuseColor.rgb*solarTint*(through*.96+.28)*(1.-dusk);
      `}
      #include <opaque_fragment>`)
 }
 return material
}
