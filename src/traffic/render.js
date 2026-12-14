import {floorAt} from '../physics/urban.js'
import {objectSkin} from '../rendering/objects.js'
import * as T from 'three'
import {signalSites,signalAt} from './routes.js'
import {fleet} from './flow.js'
import {instance,prototypes,halos} from '../world/kit.js'
import {batch} from '../../shapes.js'

const red=0xff3524,green=0x45ff76,amber=0xffb326,off=0x232c32
const color=new T.Color()
function lights(city,root,climate,quality){
 const parts=[],heads=[]
 const fixture=batch(({box})=>{
   for(const site of signalSites(city)){
     const {node,a,x,z,dx,dz,lampX,lampZ,arm}=site
     box(x-dz*arm/2,5.44,-z-dx*arm/2,arm+.54,.13,.12,'#49515a',0,0,0,-a)
     if(node===4)box(x-dz*1.76,4.96,-z-dx*1.76,2.09,.63,.074,'#146656',0,0,0,-a)
     for(let j=0;j<3;j++){
       parts.push({x:lampX-dx*.237,z:lampZ-dz*.237,y:5.56-j*.503,a,scale:.184})
     }
     parts.push({x:x-dx*.252,z:z-dz*.252,y:2.78,a,scale:.167})
     heads.push({...site,x:lampX-dz*.59-dx*.238,z:lampZ+dx*.59-dz*.238})
   }
 })
 root.add(fixture)
 fixture.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true}})
 const lensMat=new T.MeshBasicMaterial()
 lensMat.onBeforeCompile=s=>{
   s.vertexShader='varying vec2 radial;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      radial=position.xy;`)
   s.fragmentShader='varying vec2 radial;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      float d=length(radial);
      vec2 cell=fract(radial*9.)-.5;
      float detail=1.-smoothstep(.016,.073,length(fwidth(radial)));
      float dots=1.-smoothstep(.32,.45,length(cell));
      outgoingLight*=1.-.57*smoothstep(.69,1.,d);
      outgoingLight*=1.+detail*(dots-.48)*.72;
      outgoingLight+=.078*smoothstep(.86,1.,radial.y+.18*(1.-d));
      #include <opaque_fragment>`)
 }
 const lenses=new T.InstancedMesh(new T.CircleGeometry(1,20),lensMat,parts.length)
 for(const [i,p] of parts.entries())instance(lenses,i,p.x,p.y,p.z,-p.a,p.scale)
 root.add(lenses)
 const glow=quality.economical?null:new T.InstancedMesh(new T.PlaneGeometry(1.49,1.49),new T.ShaderMaterial({
   uniforms:{night:climate.u.night,haze:climate.u.rainfall},transparent:true,blending:T.AdditiveBlending,depthWrite:false,
   vertexShader:`varying vec2 xy; varying vec3 tint;
    void main(){
      xy=uv*2.-1.; tint=instanceColor;
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
   fragmentShader:`varying vec2 xy; varying vec3 tint; uniform float night,haze;
    void main(){
      float radial=max(0.,1.-length(xy));
      gl_FragColor=vec4(tint,radial*radial*(.095+.58*night+.21*haze));
      #include <colorspace_fragment>
    }`
 }),parts.length)
 if(glow){
    for(const [i,p] of parts.entries())instance(glow,i,p.x-.061*Math.sin(p.a),p.y,p.z-.061*Math.cos(p.a),-p.a)
    root.add(glow)
 }
 const path=new T.Shape()
 path.moveTo(-.21,0);path.lineTo(-.029,-.184);path.lineTo(-.029,-.057)
 path.lineTo(.2,-.057);path.lineTo(.2,.058);path.lineTo(-.029,.058);path.lineTo(-.029,.184)
 path.closePath()
 const arrows=new T.InstancedMesh(new T.ShapeGeometry(path),new T.MeshBasicMaterial(),heads.length)
 for(const [i,p] of heads.entries())instance(arrows,i,p.x,5.56,p.z,-p.a)
 root.add(arrows)
 let last=-1
 return (time,stage)=>{
   if(Math.floor(time/100)===last)return
   last=Math.floor(time/100)
   for(const [i,p] of heads.entries()){
    const s=signalAt(p.node,p.axis,time,stage)
    for(const [j,shade] of [s.main==='red'?red:off,s.main==='yellow'?amber:off,s.main==='green'?green:off,s.main==='off'?off:s.walk?green:red].entries()){
      lenses.setColorAt(i*4+j,color.set(shade))
      glow?.setColorAt(i*4+j,color.set(shade===off?0:shade))
    }
    arrows.setColorAt(i,color.set(s.arrow?green:off))
   }
   if(glow)glow.instanceColor.needsUpdate=true
   lenses.instanceColor.needsUpdate=arrows.instanceColor.needsUpdate=true
 }
}
// Ride types keep their original gameplay IDs. These offsets match Blender's
// independent body pivots. Motorbike wheels sit on the centre line.
const rides=[
 {name:'Pulse',width:1.821,length:4.06,axles:[.838,1.336,.33,1]},
 {name:'Comet',width:.72,length:2.26,axles:[0,.71,.33,0]},
 {name:'Harana',width:2.02,length:4.44,axles:[1,1.43,.452,1]},
 {name:'Tamaraw',width:1.52,length:2.12,axles:[.676,.77,.393,1]}
]
export function streetTraffic(zone,root,quality,climate,probe){
 const cars=new Map()
 const signal=zone.urban?lights(zone,root,climate,quality):()=>{}
 const tires=objectSkin(climate,quality,'fleet',probe)
 const light=new T.MeshBasicMaterial()
 const emitters=new T.InstancedMesh(new T.BoxGeometry(1,1,1),light,352)
 emitters.frustumCulled=false;emitters.count=0
 root.add(emitters)
 const cones=halos(root,220)
 const parked=(zone.urban?.docks||[]).map(([x,z,yaw,model],i)=>({id:80+i,x,z,yaw,model,parked:true,roll:0}))
 const blended=new Map()
 let wheel,midWheel,simpleWheel,disposed=false,kit,previousTime=0
 prototypes('vehicles').then(library=>{
   if(disposed){for(const g of Object.values(library))g.dispose();return}
   kit=library
   function group(name,capacity){
      const mesh=new T.InstancedMesh(kit[name],tires,capacity)
      mesh.count=0
      mesh.frustumCulled=false
      mesh.receiveShadow=true
      mesh.castShadow=!quality.economical||!name.endsWith("Low")
      root.add(mesh)
      return mesh
   }
   if(zone.urban)for(const [i,s] of fleet.entries()){
     cars.set(i,group(s.name,30))
     cars.set(i+fleet.length,group(s.name+'Low',30))
   }
   for(const s of rides)cars.set(s.name,group(s.name,24))
   wheel=group('Wheel',212)
   midWheel=group('WheelMid',212)
   simpleWheel=group('WheelLow',212)
   simpleWheel.castShadow=false
   climate.dirty()
 }).catch(e=>console.error('Traffic assets failed',e))
 function update(camera,g,t,onScreen){
   signal(t,g.flow?.stage)
   if(!kit)return
   const sets=[...cars.values(),wheel,midWheel,simpleWheel,emitters]
   for(const mesh of sets)mesh.count=0
   cones.clear()
   const h=climate.u.night.value
   const tier=quality.current.detail
   const near=[7,11,17,26,38,50][tier]
   const dt=Math.max(0,t-previousTime)
   const mix=1-Math.exp(-dt/57)
   previousTime=t
   for(const v of [...(g.flow?.cars||[]),...parked,...g.vehicles]){
    const ride=v.type!==undefined&&v.model===undefined
    const key=ride?'ride'+v.id:v.id
    const dist=Math.hypot(v.x-camera.x,v.z+camera.z)
    if(dist>(quality.economical?61:107)||(dist>10&&!onScreen(v.x,v.z,6.3)))continue
    const conf=ride?rides[v.type]:fleet[v.model]
    const [dx,dz,r,dual]=conf.axles
    const p=blended.get(key)||{x:v.x,z:v.z,yaw:v.yaw}
    if((p.last??-999)<t-360||Math.hypot(p.x-v.x,p.z-v.z)>4){p.x=v.x;p.z=v.z;p.yaw=v.yaw}
    p.last=t
    p.x+=(v.x-p.x)*mix;p.z+=(v.z-p.z)*mix
    const turn=v.yaw-p.yaw
    p.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*mix
    if(ride){
      p.x=v.x;p.z=v.z;p.yaw=v.yaw
      p.spin=((p.spin||0)+v.speed*Math.min(.16,dt*.001)/r)%(Math.PI*2)
    }
    blended.set(key,p)
    const c=Math.cos(p.yaw),s=Math.sin(p.yaw)
    const y=ride?floorAt(zone,p.x,p.z)+.024:v.parked?.184:.024
    const body=cars.get(ride?conf.name:v.model+(dist>near?fleet.length:0))
    const speed=Math.min(1,Math.abs(v.speed??v.v??0)/7)
    const spring=speed*(.013*Math.sin(p.z*1.37+p.x*.39)+.004*Math.sin(t*.027))
    const pitch=v.brake&&speed>.02?-.013:spring*.46
    instance(body,body.count,p.x,y+spring,p.z,-p.yaw,1,1,1,pitch)
    body.setColorAt(body.count++,color.set(v.damaged?0x474340:0xffffff))
    cones.draw(p.x,y+.023,p.z,-p.yaw,conf.width*2,conf.length*1.62)
    const at=(u,w)=>[p.x+u*c+w*s,p.z-u*s+w*c]
    const hub=dist<near*.58&&tier>=2?wheel:dist<near*1.18?midWheel:simpleWheel
    for(const a of [-1,1])for(const b of dual?[-1,1]:[0]){
      const [x,z]=at(b*dx,a*dz)
      if(dist<near&&tier>=2)cones.draw(x,y+.028,z,-p.yaw,r*2.1,r*2.69,0x080706)
      const steering=a===1&&v.turn?-.163*v.turn*speed:0
      instance(hub,hub.count++,x,y+r,z,-p.yaw+steering,dual?r:r*.58,r,r,ride?-p.spin:-v.roll)
    }
    if(v.parked||v.damaged||ride&&v.driver<0)continue
    const lamp=(side,front,size,width,shade,dy)=>{
      const [x,z]=at(side*conf.width,front*conf.length)
      instance(emitters,emitters.count,x,y+dy+spring+pitch*front*conf.length,z,-p.yaw,width,size,.066)
      emitters.setColorAt(emitters.count++,color.set(shade))
    }
    const blink=t%760<378
    for(const a of [-1,1]){
     if(!dual){
       if(a<0)lamp(0,.294,.083,.239,0xfff3bd,1.042)
       else lamp(0,-.334,.071,.29,v.brake?0xff321b:0x982521,.879)
       continue
     }
     if(ride&&v.type>=2)continue // The bespoke jeepney and ATV have inset lamp meshes.
     const projector=ride||[0,1,5,8].includes(v.model)
     const face=.5+(projector?.103:.064)/conf.length
     lamp(a*(projector?.277:.34),face,.052,conf.width*(projector?.041:.172),0xfff3bd,projector?.633:.666)
     lamp(a*.34,-face,.043,conf.width*.145,v.brake?0xff321b:0x982521,.68)
     if(blink&&a===v.turn||v.waiting==='closed'&&blink){
       for(const front of [-1,1])lamp(a*.389,.518*front,.18,.139,amber,.72)
     }
     if(v.model===6)lamp(a*.18,.198,.241,.61,a===(blink?1:-1)?0xff1f32:0x4088ff,conf.height)
    }
    if(h>.11){
     const [x,z]=at(0,conf.length*.5+2.56)
     cones.draw(x,.069,z,-p.yaw,4.65,9.68,0xffdb94)
     if(v.brake){
      const [bx,bz]=at(0,-.62*conf.length)
      cones.draw(bx,.069,bz,-p.yaw,2.68,2.91,0xf54816)
     }
    }
   }
   cones.finish()
   for(const mesh of sets){
     mesh.instanceMatrix.needsUpdate=true
     if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
   }
 }
 return {update,get loaded(){return !!kit},dispose(){disposed=true;if(!kit)tires.dispose();if(kit)for(const g of Object.values(kit))g.dispose()}}
}
