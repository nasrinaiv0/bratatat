import * as T from 'three'
import {network,signalAt} from './routes.js'
import {fleet} from './flow.js'
import {instance,prototypes,halos} from '../world/kit.js'
import {batch} from '../../shapes.js'

const red=0xff3524,green=0x45ff76,amber=0xffb326,off=0x232c32
const color=new T.Color()
function lights(city,root){
 const parts=[]
 const heads=[]
 const steel='434956',dark='171f2b'
 const fixture=batch(({box,pipe})=>{
  for(const node of network(city).nodes)for(let i=0;i<4;i++){
    const a=i*Math.PI/2
    const side=i%2?node.depth:node.width
    const width=i%2?node.width:node.depth
    const dx=Math.sin(a),dz=Math.cos(a)
    const x=node.x+dz*(side+.66)+dx*(width+.72)
    const z=node.z-dx*(side+.66)+dz*(width+.72)
    const arm=side-.9
    const lampX=x-dz*arm,lampZ=z+dx*arm
    const shell=(px,py,pz,w,h,d,c)=>box(px,py,-pz,w,h,d,'#'+c,0,0,0,-a)
    pipe(x,2.79,-z,.076,.125,5.55,'#'+steel,0,0,7)
    shell(x,1.21,z,.293,2.1,.293,steel)
    shell(x-dz*arm/2,5.44,z+dx*arm/2,arm+.54,.13,.12,steel)
    shell(lampX,5.06,lampZ,.66,1.69,.38,dark)
    shell(lampX+dx*.218,5.06,lampZ+dz*.218,.52,1.47,.09,'344052')
    for(let j=0;j<3;j++)shell(lampX+dx*.276,4.57+j*.472,lampZ+dz*.276,.57,.036,.048,steel)
    shell(lampX-dz*.59,5.56,lampZ+dx*.59,.54,.58,.33,dark)
    shell(x,2.74,z,.48,.78,.39,dark)
    // Lens hoods and separate directional and pedestrian signals.
    for(let j=0;j<3;j++){
      const y=5.56-j*.503
      shell(lampX-dx*.21,y+.202,lampZ-dz*.21,.556,.06,.45,steel)
      parts.push({x:lampX-dx*.212,z:lampZ-dz*.212,y,a,scale:.184})
    }
    parts.push({x:x-dx*.24,z:z-dz*.24,y:2.78,a,scale:.167})
    heads.push({node:node.index,axis:i%2,x:lampX-dz*.59-dx*.205,z:lampZ+dx*.59-dz*.205,a})
    // Roadside box shows a regulatory speed and a fictional street plate.
    if(node.index===4){
      shell(x-dz*1.76,4.96,z+dx*1.76,2.09,.63,.074,'146656')
    }
  }
 })
 root.add(fixture)
 fixture.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true}})
 const lenses=new T.InstancedMesh(new T.CircleGeometry(1,12),new T.MeshBasicMaterial(),parts.length)
 for(const [i,p] of parts.entries())instance(lenses,i,p.x,p.y,p.z,-p.a,p.scale)
 root.add(lenses)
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
    for(const [j,shade] of [s.main==='red'?red:off,s.main==='yellow'?amber:off,s.main==='green'?green:off,s.main==='off'?off:s.walk?green:red].entries())lenses.setColorAt(i*4+j,color.set(shade))
    arrows.setColorAt(i,color.set(s.arrow?green:off))
   }
   lenses.instanceColor.needsUpdate=arrows.instanceColor.needsUpdate=true
 }
}
export function streetTraffic(zone,root,quality,climate){
 const cars=new Map()
 const signal=lights(zone,root)
 const tires=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 const light=new T.MeshBasicMaterial()
 const emitters=new T.InstancedMesh(new T.BoxGeometry(1,1,1),light,256)
 emitters.frustumCulled=false;emitters.count=0
 root.add(emitters)
 const cones=halos(root,78)
 const parked=zone.urban.docks.map(([x,z,yaw,model],i)=>({id:80+i,x,z,yaw,model,parked:true,roll:0}))
 const blended=new Map()
 let wheel,simpleWheel,disposed=false,kit,previousTime=0
 prototypes('vehicles').then(library=>{
   if(disposed){for(const g of Object.values(library))g.dispose();return}
   kit=library
   for(const [i,s] of fleet.entries()){
    const body=new T.InstancedMesh(kit[s.name],tires,30)
    cars.set(i,body)
    body.count=0;body.frustumCulled=false;body.castShadow=body.receiveShadow=true
    root.add(body)
   }
   wheel=new T.InstancedMesh(kit.Wheel,tires,120)
   wheel.frustumCulled=false;wheel.count=0;wheel.castShadow=true
   root.add(wheel)
   simpleWheel=new T.InstancedMesh(kit.WheelLow,tires,120)
   simpleWheel.frustumCulled=false;simpleWheel.count=0
   root.add(simpleWheel)
 }).catch(e=>console.error('Traffic assets failed',e))
 function update(camera,g,t,onScreen){
   signal(t,g.flow?.stage)
   if(!kit)return
   const sets=[...cars.values(),wheel,simpleWheel,emitters]
   for(const mesh of sets)mesh.count=0
   cones.clear()
   const h=climate.u.night.value
   const mix=1-Math.exp(-Math.max(0,t-previousTime)/57)
   previousTime=t
   for(const v of [...(g.flow?.cars||[]),...parked]){
    const dist=Math.hypot(v.x-camera.x,v.z+camera.z)
    if(dist>(quality.economical?61:107)||(dist>8&&!onScreen(v.x,v.z,5.5)))continue
    const conf=fleet[v.model]
    const [dx,dz,r,dual]=conf.axles
    const p=blended.get(v.id)||{x:v.x,z:v.z,yaw:v.yaw}
    if((p.last??-999)<t-360||Math.hypot(p.x-v.x,p.z-v.z)>4){p.x=v.x;p.z=v.z;p.yaw=v.yaw}
    p.last=t
    p.x+=(v.x-p.x)*mix;p.z+=(v.z-p.z)*mix
    const turn=v.yaw-p.yaw
    p.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*mix
    blended.set(v.id,p)
    const c=Math.cos(p.yaw),s=Math.sin(p.yaw)
    const y=v.parked?.184:.024
    const body=cars.get(v.model)
    instance(body,body.count,p.x,y,p.z,-p.yaw)
    body.setColorAt(body.count++,color.set(v.damaged?0x474340:0xffffff))
    cones.draw(p.x,y+.023,p.z,-p.yaw,conf.width*2,conf.length*1.62)
    const at=(u,w)=>[p.x+u*c+w*s,p.z-u*s+w*c]
    const hub=dist>(quality.economical?12:25)?simpleWheel:wheel
    for(const a of [-1,1])for(const b of dual?[-1,1]:[0]){
      const [x,z]=at(b*dx,a*dz)
      instance(hub,hub.count++,x,y+r,z,-p.yaw,r,r,r,-v.roll)
    }
    if(v.parked||v.damaged)continue
    const lamp=(side,front,size,width,shade,dy)=>{
      const [x,z]=at(side*conf.width,front*conf.length)
      instance(emitters,emitters.count,x,y+dy,z,-p.yaw,width,size,.091)
      emitters.setColorAt(emitters.count++,color.set(shade))
    }
    const blink=t%760<378
    for(const a of [-1,1]){
     lamp(a*.306,.51,.139,conf.width*.186,0xfff3bd,.66)
     lamp(a*.34,-.516,.154,conf.width*.195,v.brake?0xff321b:0x982521,.68)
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
 return {update,dispose(){disposed=true;if(kit)for(const g of Object.values(kit))g.dispose()}}
}
