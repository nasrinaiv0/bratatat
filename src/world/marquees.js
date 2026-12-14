import {avenueFilm} from '../rendering/media-wall.js'
// Building-mounted light boxes. Dimensions are metres and yaw is measured
// from the face normal (+Z in render space). Gameplay north is -Z here.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {batch} from '../../shapes.js'
import {glb,unpack,release} from './stream.js'
import {inside} from '../../districts.js'

const art=[
 ['VoltCat','BRATATAT','TITAN   PROTOCOL','VOLT CAT',0x6625ff,0x94ff23],
 ['Aquila','AQUILA','BEYOND   ORBIT','BGC   09',0xdf2557,0xffaa42],
 ['Koi','AGOS','OCEAN   LIGHTS','AGOS',0x034aa5,0x21edff]
]
const pi=Math.PI
export function marquees(city){
 if(city.city!=='bgc')return []
 if(city.urban)return [
   // Commercial corner returns sit above the roof deck and stairs.
   [-22.5,10.87,-11.34,0,19.58,8.29,0,true],
   [22.5,10.87,11.34,pi,19.58,8.29,2,true],
   [42.61,12.24,-9.81,0,12.84,8.55,1],
   [9.78,14.06,-40.6,-pi/2,16.38,9.88,2],
   [-9.56,12.54,41.98,pi/2,17.16,8.68,1],
   [-42.35,12.04,9.72,pi,12.34,8.42,0]
 ]
 // Find real planar facade segments on imported footprints. Reject back
 // faces and short or low elevations instead of spawning detached signs.
 const sites=[]
 for(const [height,pts] of city.blocks){
   if(height<8.8)continue
   for(let i=0;i<pts.length;i+=2){
     const j=(i+2)%pts.length,dx=pts[j]-pts[i],dy=pts[j+1]-pts[i+1]
     const size=Math.hypot(dx,dy)
     if(size<10)continue
     const x=(pts[j]+pts[i])/2,z=(pts[j+1]+pts[i+1])/2
     const d=Math.hypot(city.x-x,city.z-z)
     if(d>108||d<6)continue
     let nx=dy/size,nz=-dx/size
     if(inside(x+nx*.1,z+nz*.1,pts)){nx=-nx;nz=-nz}
     const facing=((city.x-x)*nx+(city.z-z)*nz)/d
     if(facing<.31)continue
     const w=Math.min(21.6,size-1.5,(height-5.61)*2.22)
     if(w<8)continue
     const h=w*.45,y=Math.min(height-h/2-.66,7+h/2)
     sites.push({pts,rank:d/(.46+facing),at:[x+.48*nx,y,-z-.48*nz,Math.atan2(nx,-nz),w,h]})
   }
 }
 const chosen=[]
 for(const s of sites.sort((a,b)=>a.rank-b.rank)){
    if(chosen.some(o=>o.pts===s.pts||Math.hypot(o.at[0]-s.at[0],o.at[2]-s.at[2])<27))continue
    chosen.push(s)
    if(chosen.length===3)break
 }
 return chosen.map((s,i)=>[...s.at,i])
}

// One immutable glyph atlas per BGC scene. All lighting, depth, subject
// movement and travel across the curved LED surface are rendered in 3D.
function lettering(){
 const c=document.createElement('canvas')
 c.width=c.height=1024
 const ctx=c.getContext('2d')
 for(const [i,[,title,line,side]] of art.entries()){
    ctx.save()
    ctx.translate(0,i*320)
    ctx.fillStyle='white'
    ctx.textAlign='center'
    ctx.font='italic 1000 86px "Exo 2",sans-serif'
    ctx.fillText(title,249,171,424)
    ctx.font='800 24px sans-serif'
    ctx.fillText(line,249,211,378)
    ctx.fillRect(46,92,56,4)
    ctx.fillRect(396,92,56,4)
    ctx.font='bold 20px sans-serif'
    ctx.fillText('BGC    /    0'+(i+1),249,101)
    ctx.font='italic 900 94px "Exo 2",sans-serif'
    ctx.fillText(side,774,175,416)
    ctx.restore()
 }
 const map=new T.CanvasTexture(c)
 map.anisotropy=4
 return map
}

function cabinet(w,h,wrap){
 const r=3.08,front=wrap?w-r:w,arc=wrap?r*pi/2:0,width=front+arc+(wrap?8.58:0)
 function station(u){
   if(u<=front)return [u-w/2,0,0]
   const a=Math.min(pi/2,(u-front)/r)
   return [w/2-r+r*Math.sin(a),r*(Math.cos(a)-1)-Math.max(0,u-front-arc),a]
 }
 const path=[0,front]
 if(wrap){
   for(let i=1;i<=14;i++)path.push(front+arc*i/14)
   path.push(width)
 }
 const pos=[],uv=[],index=[]
 for(const [i,u] of path.entries()){
   const [x,z]=station(u)
   for(const v of [0,1]){
     pos.push(x,(v-.5)*h,z)
     uv.push(u/width,v)
   }
   const j=i*2
   if(i)index.push(j-2,j,j+1,j-2,j+1,j-1)
 }
 const face=new T.BufferGeometry()
 face.setIndex(index)
 face.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 face.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 const steel='#151d27'
 const frame=batch(({box})=>{
   for(let i=1;i<path.length;i++){
     const [x,z]=station(path[i]),[a,b]=station(path[i-1])
     const f=Math.atan2(b-z,x-a),len=Math.hypot(x-a,z-b)
     const beam=(y,thick,d,offset,c)=>box((x+a)*.5+offset*Math.sin(f),y,(z+b)*.5+offset*Math.cos(f),len+.012,thick,d,c,0,0,0,f)
     beam(0,h+.3,.29,-.301,steel)
     for(const side of [-1,1]){
       beam(side*(h*.5+.071),.155,.72,-.168,'#354250')
       beam(side*(h*.5+.076),.027,.042,.206,'#9daaaf')
     }
   }
   for(const u of [0,width]){
     const [x,z,a]=station(u)
     box(x,0,z,.18,h,.4,steel,0,0,0,a)
   }
   if(!wrap){
     for(const x of [-.37,-.14,.14,.37]){
       for(const y of [-.382,.382])box(x*w,y*h,-.991,.16,.256,1.53,steel,0)
     }
   }
   if(wrap){
     // Cantilevered rails are tied back into the roof perimeter. Supports
     // run outside the playable deck rather than crossing the rooftop exit.
     for(const u of [.96,4.72,8.15,12.38,front-1.09,width-7,width-3,width-.61]){
       const [x,z,a]=station(u)
       const column=(y,dist,l,height,depth)=>box(x-dist*Math.sin(a),y,z-dist*Math.cos(a),l,height,depth,steel,0,0,0,a)
       column(-.92,.56,.246,h+2.59,.24)
       column(-6.23,.735,.438,.4,.996)
       for(const y of [-3,0,3])column(y,.621,.391,.223,.556)
     }
     for(let j=-3;j<=3;j++)box(-1.54,j,-.519,16.12,.128,.21,'#3c434f',0)
   }
 })
 return {face,frame,front:front/width,station}
}
function led(map,id,end,clock,night,film){
 return new T.ShaderMaterial({
   uniforms:{feature:{value:film.texture},hasFilm:film.amount,letter:{value:map},row:{value:id},end:{value:end},tick:clock,night,
     a:{value:new T.Color(art[id][4])},b:{value:new T.Color(art[id][5])}},
   vertexShader:`varying vec2 panel;
    void main(){panel=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 panel;
    uniform sampler2D letter,feature;uniform float hasFilm;
    uniform float row,end,tick,night;
    uniform vec3 a,b;
    void main(){
      vec2 p=panel;
      float side=smoothstep(end,end+.155,p.x);
      float x=p.x/end;
      vec2 c=vec2((x-.813)*1.87,p.y-.53);
      float d=length(c);
      float flow=tick*.43+row*3.;
      float swirl=sin(flow+5.*p.y-4.*p.x)*.115;
      float lane=abs(p.y-.43-.295*sin(x*3.21+flow*.72)-swirl);
      float halo=exp(-5.3*abs(d-.39));
      vec3 col=mix(a*.039,a*.69,smoothstep(-.4,1.2,x+swirl));
      col+=a*(.086+.55*halo)+b*.238*exp(-lane*9.);
      col+=mix(a,b,.56)*exp(-88.*lane)*.61;
      float ring=abs(fract(d*5.4-flow*.38)-.5);
      col+=b*(1.-smoothstep(.005,.013+fwidth(d)*5.4,ring))*.42*halo;
      col*=.68+.32*smoothstep(.0,.09,min(p.y,1.-p.y));
      float tx=side>.5?.5+(p.x-end-.15)/max(.03,1.-end-.15)*.5:x*.94;
      float show=side>.5?step(.51,tx)*step(tx,.99):step(tx,.494);
      vec2 q=vec2(clamp(tx,.0,1.),1.-(row*320.+(1.-p.y)*320.)/1024.);
      float ink=texture2D(letter,q).a*show;
      col=mix(col,mix(vec3(1.),b,step(p.y,.38)*.93)*1.54,ink);
      if(hasFilm>.5){
        float frontX=clamp(x*.934,.001,.999);
        vec2 movieUV=vec2(frontX,1.-(row+.006+.988*(1.-p.y))/3.);
        vec3 footage=texture2D(feature,movieUV).rgb;
        // Blend the video into the corner return. The wrap carries the
        // district title while the main LED face plays the commercial.
        float turn=smoothstep(.872,1.061,x)*step(end,.99);
        col=mix(footage*1.34+a*(.039+.128*halo),col,turn);
      }
      vec2 cells=p*vec2(1268.,415.);
      float nearLED=1.-smoothstep(.24,.7,fwidth(cells.y));
      col*=1.-.21*nearLED*smoothstep(.36,.49,abs(fract(cells.y)-.5));
      gl_FragColor=vec4(col*(1.19-.32*night),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
 })
}

function sculpture(clock){
 return new T.ShaderMaterial({
   uniforms:{tick:clock},side:T.DoubleSide,vertexColors:true,
   vertexShader:`uniform float tick;
    attribute float glow,subject;
    varying vec3 ink,n,eye;
    varying float lit;
    void main(){
     vec3 p=position;
     if(subject>1.5)p.z+=.241*smoothstep(-.17,1.23,-p.x)*sin(tick*3.91+p.x*3.);
     n=normalize(normalMatrix*normal);
     vec4 mv=modelViewMatrix*vec4(p,1.);
     eye=-mv.xyz;
     lit=glow;ink=color;
     gl_Position=projectionMatrix*mv;
    }`,
   fragmentShader:`varying vec3 ink,n,eye;varying float lit;
    void main(){
      vec3 N=normalize(n),V=normalize(eye);
      if(dot(N,V)<0.)N=-N;
      vec3 L=normalize(vec3(-.38,.89,.42));
      float rim=pow(1.-abs(dot(V,N)),3.);
      vec3 c=ink*(.35+1.19*max(dot(N,L),0.));
      c+=vec3(.49,.72,1.)*rim*.88+vec3(.92,.83,1.)*pow(max(dot(reflect(-V,N),L),0.),47.);
      gl_FragColor=vec4(mix(c,ink*1.92,lit),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
 })
}

export function cityScreens(city,root,quality,climate,prefs){
 const sites=marquees(city)
 if(!sites.length)return
 let closed=false
 const clock={value:0},map=lettering(),film=prefs.motion===false?null:avenueFilm()
 const panels=sites.map(([x,y,z,angle,w,h,id,corner])=>{
    const {face,frame,front}=cabinet(w,h,corner)
    const panel=new T.Mesh(face,led(map,id,front,clock,climate.u.night,film||{texture:map,amount:{value:0}}))
    frame.name='BGC LED / '+art[id][0]
    frame.position.set(x,y,z)
    frame.rotation.y=angle
    for(const part of frame.children)part.castShadow=part.receiveShadow=true
    frame.add(panel)
    root.add(frame)
    return {frame,id,h,w,corner,x,z}
 })
 const ready=glb('bgc/marquee.glb').then(source=>{
    if(closed){release(source);return}
    source.updateMatrixWorld(true)
    const skin=sculpture(clock)
    const geometries=new Map()
    for(const site of panels){
      const {id,frame}=site
      if(!geometries.has(id)){
         const pieces=[]
         source.getObjectByName(art[id][0]).traverse(mesh=>{
            if(!mesh.isMesh)return
            const g=unpack(mesh),n=g.attributes.position.count
            g.setAttribute('glow',new T.Uint8BufferAttribute(new Uint8Array(n).fill(mesh.material.name==='Light'?1:0),1))
            g.setAttribute('subject',new T.Uint8BufferAttribute(new Uint8Array(n).fill(id),1))
            pieces.push(g)
         })
         geometries.set(id,mergeGeometries(pieces))
         pieces.forEach(g=>g.dispose())
      }
      site.model=new T.Mesh(geometries.get(id),skin)
      frame.add(site.model)
    }
    release(source)
 }).catch(e=>console.error('BGC display assets failed',e))
 return {
    ready:Promise.all([ready,film?.ready]),panels,film,
    update(p,time){
      const t=clock.value=prefs.motion===false?0:time*.001
      let visible=false
      for(const {frame,model,h,w,id,corner,x,z} of panels){
        const range=quality.economical?86:149
        frame.visible=(p.x-x)**2+(p.z-z)**2<range*range
        if(frame.visible)visible=true
        if(!model||!frame.visible)continue
        const a=t*.87+id*1.47
        const scale=Math.min(h*(id===1?.35:.402),w*(id===2?.16:.189))
        model.scale.setScalar(scale)
        model.position.set(w*(corner?.229:.256)+.32*Math.sin(a),
                           .23*Math.sin(a*1.43)-h*.029,scale*(.263+.128*Math.sin(a)))
        model.rotation.set(-.158+.113*Math.cos(a),.28*Math.sin(a)+(corner?.254:0),id===1?-.109*t:.075*Math.cos(a*.73))
      }
      film?.update(visible,time)
    },
    dispose(){closed=true;map.dispose();film?.dispose()}
 }
}
