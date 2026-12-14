import {cloudField} from './clouds.js'
// Architectural glass and wall relief. World-space metres keep the size of
// floors, panes and weather streaks independent of the exported mesh bounds.
export const facadeGLSL=`
 float seedRoom(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1043,.1931,.0892));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
 }
 vec2 elevation(vec3 p,vec3 normalW){
    return vec2(abs(normalW.x)>.65?p.z:p.x,p.y+1.576);
 }
 float reveal(vec2 cell,vec2 inset){
    vec2 d=min(cell,1.-cell);
    vec2 px=clamp(fwidth(cell)*.66,vec2(.003),vec2(.072));
    vec2 a=smoothstep(inset-px,inset+px,d);
    return a.x*a.y;
 }
 vec3 room(vec3 p,vec3 n,vec3 ray,vec3 reflection,vec3 lighting,float f,float night,float office){
    vec2 plane=elevation(p,n);
    vec2 uv=plane/vec2(1.845,3.51)+vec2(.11,.205);
    vec2 cell=fract(uv);
    float seed=seedRoom(floor(uv)+floor(abs(p.xz*n.xz)));
    float section=seedRoom(vec2(floor(uv.y),floor(uv.x/5.)));
    vec2 pos=cell*2.-1.;
    // Project into a 3D room bounded by side walls, floor, ceiling and back wall.
    vec3 tangent=normalize(cross(n,vec3(0.,1.,0.))+vec3(.00001,0.,0.));
    vec3 d=vec3(dot(tangent,ray)*1.77,ray.y, -max(.12,-dot(n,ray))*.52);
    vec3 a=vec3(pos,1.);
    vec3 farT=(1.-a*sign(d))/max(abs(d),vec3(.0001));
    vec3 hit=a+d*min(farT.x,min(farT.y,farT.z));
    float on=step(.589,section*.64+seed*.36);
    vec3 lamp=mix(vec3(1.,.583,.279),vec3(.69,.82,.93),smoothstep(.56,.84,section));
    float edge=1.-max(abs(hit.x),abs(hit.z));
    float ceiling=step(.996,hit.y);
    float wall=step(.998,abs(hit.x));
    float shade=.42+ceiling*.56+wall*.21+.16*hit.y+.15*edge;
    float strip=(1.-smoothstep(.041,.083,abs(abs(hit.z)-.41)))*(1.-smoothstep(.6,.72,abs(hit.x)))*ceiling;
    float furniture=step(.56,seed)*step(hit.y,-.19)*step(abs(hit.x+.19),.36);
    float blind=step(.39,seed)*smoothstep(.3,.34,cell.y-.52*seed);
    float slat=.71+.29*smoothstep(.17,.36,fract(plane.y*7.8));
    float lightingMask=(.54+on*.73)*(.17+.83*night);
    vec3 wallColor=(.039+lightingMask*(.24+strip*1.48))*lamp*shade*(1.-furniture*.62);
    wallColor=mix(wallColor,vec3(.119,.141,.142)*slat+lamp*.27*on*night,blind);
    vec3 inside=wallColor+lighting*.24;
    float facet=.79+seed*.26;
    vec3 panel=mix(inside,reflection*(.76+.05*night),.34+.52*f)*facet;
    vec2 rim=min(cell,1.-cell);
    float insetShadow=.69+.31*smoothstep(.006,.064,min(rim.x,rim.y));
    float pane=reveal(cell,mix(vec2(.137,.178),vec2(.019,.084),office));
    vec3 sash=mix(lighting*.28,vec3(.037,.052,.071),.61);
    if(office<.5){
       float liner=reveal(cell,vec2(.11,.148));
       sash=mix(lighting,sash,liner);
    }
    return mix(sash,panel*insetShadow,pane);
 }`

export function plasterFinish(material,climate,rich){
 const u=climate.u
 material.customProgramCacheKey=()=>rich?'facade-cast':'facade-simple'
 material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{rainfilm:u.wet,grit:u.mist,frontOffset:u.frontOffset,cloudTier:u.cloudTier,cloudCover:u.cloudCover,sunVector:u.sun,nightShade:u.night})
    s.vertexShader='varying vec3 masonry;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      masonry=(modelMatrix*vec4(transformed,1.)).xyz;`)
    s.fragmentShader=`varying vec3 masonry;
    uniform sampler2D grit;
    uniform float rainfilm,nightShade;
    uniform vec3 sunVector;
    ${cloudField}
    `+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 oriented=normalize(inverseTransformDirection(normal,viewMatrix));
      float vertical=1.-smoothstep(.21,.71,abs(oriented.y));
      vec2 face=vec2(abs(oriented.x)>.62?masonry.z:masonry.x,masonry.y+1.576);
      float moss=texture2D(grit,masonry.xz*.011+face*.002).x;
      float nearGround=1.-smoothstep(-.1,.35+.44*moss,face.y);
      float shade=1.-nearGround*.39*vertical;
      ${rich?`
      float run=texture2D(grit,face*vec2(.095,.0076)).r;
      float grain=texture2D(grit,face*.437).r;
      float dirt=smoothstep(.48,.95,.74*run+.26*grain);
      vec2 seam=abs(fract(face/vec2(1.16,.593))-.5);
      float joint=smoothstep(.478,.498,max(seam.x,seam.y));
      float closeUp=1.-smoothstep(13.,39.,distance(cameraPosition,masonry));
      shade*=1.-vertical*(.12*dirt+.075*joint*closeUp+.067*(1.-grain)*closeUp);
      float visibility=cloudTransmission(grit,masonry,sunVector,nightShade);
      outgoingLight-=(1.-visibility)*(reflectedLight.directDiffuse+reflectedLight.directSpecular);
`:''}
      outgoingLight*=shade*(1.-rainfilm*(.109+.164*(1.-vertical)));
      outgoingLight=mix(outgoingLight,outgoingLight*vec3(.58,.73,.52),nearGround*vertical*moss*.67);
      #include <opaque_fragment>`)
 }
}
