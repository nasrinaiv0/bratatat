import * as T from 'three'

// Shared by the city inlay, legacy map atlas and bridge. Work in metres.
// Mip-filtered aggregate breaks up the pigment at close range. Its contrast
// falls away as the footprint grows to prevent sparkling at a grazing angle.
export const abrasion=`
float coverage(vec2 p,sampler2D noiseMap) {
 vec2 footprint=fwidth(p);
 float close=1.-smoothstep(.026,.24,max(footprint.x,footprint.y));
 float grain=texture2D(noiseMap,p*.356).r;
 float scrub=texture2D(noiseMap,p*.064).r;
 float scuff=texture2D(noiseMap,p*vec2(.104,.63)).r;
 float pit=smoothstep(.635,.776,grain*.54+scrub*.29+scuff*.17);
 float tread=1.-smoothstep(.09,.32,abs(mod(min(abs(p.x),abs(p.y))+.84,1.76)-.84));
 return clamp(.96-.086*scrub-close*(pit*.74+.066*grain+.069*scuff)-tread*.069,.07,1.);
}`

export function pavementMaterial(climate,map=null){
 const bridge=!map
 const material=new T.MeshPhongMaterial({map,shininess:17,specular:0x16181c})
 material.customProgramCacheKey=()=>bridge?'span-paint':'atlas-paint'
 material.onBeforeCompile=s=>{
    s.uniforms.gritMap=climate.u.mist
    s.uniforms.rainFilm=climate.u.wet
    s.vertexShader='varying vec2 roadUV;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      roadUV=position.xy;
    `)
    s.fragmentShader=`
     varying vec2 roadUV;
     uniform sampler2D gritMap;
     uniform float rainFilm;
     ${abrasion}
     // Filter thin paint analytically in local coordinates, including
     // perspective foreshortening of longitudinal dashes and stop bars.
     float lineAt(float u,float middle,float width){
        float aa=max(.0001,fwidth(u)*.56);
        float a=abs(u-middle);
        return (1.-smoothstep(width*.5-aa,width*.5+aa,a))*min(1.,width/aa);
     }
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=roadUV;
      float paintAge=coverage(p,gritMap);
      float base=texture2D(gritMap,p*.019).r;
      float grit=texture2D(gritMap,p*.624).r;
      ${bridge?`
        vec2 d=abs(p);
        float end=step(d.y,166.);
        float center=lineAt(d.x,.126,.113);
        float shoulder=lineAt(d.x,4.923,.13);
        float dash=lineAt(d.x,2.52,.117)*lineAt(mod(p.y,5.1),2.55,2.42);
        float stop=lineAt(d.y,25.51,.376)*step(.27,-sign(p.y)*p.x)*step(d.x,4.86);
        float crossing=lineAt(mod(p.x+.41,.82),.41,.433)*lineAt(d.y,22.84,2.43)*step(d.x,4.8);
        float asphalt=.071+.031*base+.046*(grit-.5);
        diffuseColor.rgb=vec3(asphalt)*vec3(.956,.969,1.);
        float white=max(max(stop,crossing),max(shoulder,dash*step(1.55,abs(d.y-22.84))));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.547,.093),center*paintAge*end*step(1.55,abs(d.y-22.84)));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.73,.71,.637),white*paintAge*end);
      `:`
        float ink=smoothstep(.21,.53,diffuseColor.g);
        diffuseColor.rgb*=1.+.23*(grit-.5)+.126*(base-.5);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.086,.09,.096),ink*(1.-paintAge));
      `}
      diffuseColor.rgb*=1.-rainFilm*(.31+.19*base);
    `).replace('#include <specularmap_fragment>',`
      #include <specularmap_fragment>
      specularStrength*=.23+rainFilm*2.8;
    `)
 }
 return material
}
