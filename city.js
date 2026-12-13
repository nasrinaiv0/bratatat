import {vegetation} from './src/world/kit.js'
import {streetTraffic} from './src/traffic/render.js'
import {clad,headlands} from './src/rendering/coast.js'
import {planar} from './src/rendering/planar.js'
import {sampleSwell,waterBody} from './src/rendering/hydro.js'
import {weather} from './src/rendering/weather.js'
import {airspace} from './airspace.js'
import * as T from 'three'
import {batch,half} from './shapes.js'
import {randomizer,texture,atmospheres,floor,sky,paintGround,blocks,decor} from './streets.js'

function ocean(city,palette,quality,climate,mirror){
 const economy=quality.economical
 const rand=randomizer(669)
 const world=new T.Group()
 const water=waterBody(quality,climate,mirror,city)
 world.add(water.mesh)
 const bridge=batch(({box,pipe,fin,ball})=>{
   box(0,floor-.39,0,12.86,.76,343,'#726b7c',0)
   box(0,floor+.009,0,12.7,.025,343,'#4b4d67',0)
   for(let i=-166;i<166;i+=4.25){
    for(const s of [-1,1])box(s*2.65,floor+.034,i,.099,.021,2.2,'#eee4d7',0)
   }
   for(const s of [-1,1]){
     box(.11*s,floor+.041,0,.078,.018,342,'#ffe285',0)
     box(4.99*s,floor+.041,0,.125,.018,342,'#fff4dd',0)
     box(5.57*s,floor+.084,0,1.01,.17,342,'#a59aa6',0)
     box(s*6.12,floor+.38,0,.29,.76,342,'#e9d9d5',0)
     for(let h=0;h<2;h++)box(s*6.12,floor+.83+h*.28,0,.09,.078,342,h?'!#ffc586':'#615683',0)
     for(let i=-170;i<171;i+=economy?6.8:3.4){
      box(6.12*s,floor+.9,i,.105,.41,.118,'#897f8a',0)
      box(5.96*s,floor+.57,i,.03,.13,1.63,i%2?'#444961':'#edc14c',0)
     }
   }
   for(let z=-163;z<=166;z+=24){
    box(0,floor-4.34,z,3.8,7.76,1.86,'#646682',0)
    box(0,floor-.96,z,11.6,.67,2.48,'#8d8799',0)
    for(const s of [-1,1])box(3.14*s,floor-2.32,z,4.9,1.39,2.1,'#9b98af',0,s*.63)
   }
   for(let i=0;i<5;i++){
     box(0,floor+.05,-23-i*.68,10.11,.02,.21,'#fff4cf',0)
     box(0,floor+.05,23+i*.68,10.11,.02,.21,'#fff4cf',0)
   }
   // Box girders beneath the deck and algae at the high-water mark.
   for(const x of [-4.6,-2.13,2.13,4.6]){
     box(x,floor-.98,0,.48,.79,342,'#737670',0)
     box(x,floor-1.37,0,.79,.15,342,'#464843',0)
   }
   for(let k=-163;k<=166;k+=24){
     box(0,-9.36,k,4.19,1.35,2.27,'#34413c',0)
     box(0,-8.73,k,4.27,.17,2.31,'#62685c',0)
     box(0,-7.96,k,3.89,1.27,1.928,'#4b514c',0)
     for(const s of [-1,1]){
       box(s*1.87,-6.06,k,.23,4.95,1.93,'#888887',0)
       box(s*5.93,floor-.68,k,.15,.74,.5,'#bcbdaf',0)
     }
   }
 })
 bridge.rotation.y=-city.yaw
 world.add(bridge,headlands(economy))
 const coast=batch(({box,ball})=>{
   for(const s of [-1,1]){
     ball(0,-14.78,s*269,641,21,248,'#44634e',0,38)
     box(0,-9.3,s*172,360,6.76,12,'#746f61',0)
     for(let j=0;j<(economy?30:62);j++){
       const x=(rand()-.5)*348,z=s*(182+rand()*85)
       const h=7+rand()**2*49,w=7+rand()*11,d=8+rand()*9
       const color=rand()>.6?'#a4bddd':rand()>.53?'#b2a599':'#c1c2b7'
       box(x,-6+h*.5,z,w,h,d,color,0)
       box(x,h-6,z,w+.61,.52,d+.57,'#b9b8a9',0)
       box(x+w*.12,h-5,z,w*.55,2,d*.59,'#778087',0)
     }
   }
 })
 coast.rotation.y=bridge.rotation.y
 coast.traverse(o=>{if(o.isMesh)clad(o.material,climate,quality)})
 world.add(coast)
 const boats=[]
 for(let i=0;i<(economy?3:8);i++){
   const hull=batch(({box,pipe})=>{
    box(0,0,0,1.8,.48,5.86,'#f1e9e5',.2)
    box(0,.46,.24,1.6,.73,2.09,i%2?'#327da4':'#ef6744',.15)
    box(0,.76,.13,1.5,.51,1.8,'#454278',.06)
    box(0,1.07,.2,1.8,.15,2.13,'#fff5e3',.06)
    pipe(.56,1.68,.68,.045,.045,2.2,'#feccaa')
   })
   hull.position.set((i%2?1:-1)*(21+rand()*71),floor-7.65,(rand()-.5)*98)
   world.add(hull);boats.push(hull)
 }
 const ease=boats.map(b=>b.position.clone())
 return {world,water,animate(t){
   const sec=t*.001
   boats.forEach((boat,i)=>{
     const base=ease[i],dir=i%2?1:-1
     const spin=sec*.065+1.43*i
     // Keep the vessel circuits parallel to the rotated span.
     const lx=base.x+dir*8*Math.sin(spin),lz=base.z+17*Math.cos(spin)
     const x=lx*Math.cos(city.yaw)-lz*Math.sin(city.yaw),z=lx*Math.sin(city.yaw)+lz*Math.cos(city.yaw)
     const a=Math.atan2(dir*8*Math.cos(spin),-17*Math.sin(spin))-city.yaw
     const surface=(dx,dz)=>sampleSwell(x+dx,z+dz,sec,climate.u.wind.value)
     boat.position.set(x,-9.41+surface(0,0),z)
     const u=Math.sin(a),v=Math.cos(a)
     boat.rotation.set((surface(-u,-v)-surface(u,v))*.38,a,(surface(v,-u)-surface(-v,u))*.29,'YXZ')
   })
   water.update(boats)
 }}
}

function banner(city){
 const sign=texture(512,(c,n)=>{
   c.fillStyle='#161c3a';c.fillRect(0,0,n,n)
   const hue=city.bridge?'#c4ff5f':'#90f4ff'
   c.fillStyle='#3e3694';c.fillRect(8,15,496,482)
   c.textAlign='center';c.fillStyle=hue;c.font='bold 63px sans-serif'
   c.fillText(city.label.toUpperCase(),256,140,420)
   c.fillStyle='white';c.font='italic 900 90px sans-serif'
   c.fillText(city.area.toUpperCase(),256,290,450)
   c.fillStyle=hue
   c.fillRect(56,366,400,13);c.fillRect(102,416,308,13)
 },false)
 const post=new T.Group()
 const head=new T.Mesh(new T.PlaneGeometry(5.08,1.66),new T.MeshBasicMaterial({map:sign,side:T.DoubleSide}))
 head.position.y=3.32;post.add(head)
 post.add(batch(({box})=>{
  for(const s of [-1,1])box(s*2.4,.97,-.11,.116,5.3,.15,'#414967',0)
  box(0,3.32,-.092,5.24,1.79,.132,'#23233c',0)
 }))
 post.rotation.y=-city.yaw
 post.position.set(city.x+Math.sin(city.yaw)*20,0,-city.z-Math.cos(city.yaw)*20)
 return post
}

export function cityModel(city,scene,quality,renderer,prefs){
 const palette=atmospheres[city.light],night=city.light==='night'
 const terrain=new T.Group()
 const initial=city.light==='dawn'?'golden':city.light
 const climate=weather(scene,terrain,renderer,quality,initial,city)
 const traffic=airspace({city,light:city.light,simple:quality.economical})
 terrain.add(traffic.group)
 const mirror=city.bridge?planar(scene,renderer,quality,climate):null
 const sea=city.bridge?ocean(city,palette,quality,climate,mirror):null
 const fixtures=new T.Group()
 fixtures.position.y=floor
 terrain.add(fixtures)
 let planting
 if(sea){
   terrain.add(sea.world)
   planting={trees:[],shops:[],poles:[],walls:[]}
   const c=Math.cos(city.yaw),s=Math.sin(city.yaw)
   for(const side of [-1,1])for(let z=-163;z<=163;z+=18){
     const x=5.81*side
     planting.poles.push([x*c-z*s,-x*s-z*c,(side===1?Math.PI:0)-city.yaw,1,.033])
   }
 }
 else{
  terrain.add(paintGround(city,palette,city.x,city.z,311,quality.economical))
  terrain.add(blocks(city,palette,climate,quality))
  planting=decor(city)
 }
 const grove=vegetation(city,fixtures,quality,climate,prefs.motion,planting)
 const fleet=streetTraffic(city,fixtures,quality,climate)
 const frustum=new T.Frustum(),viewProjection=new T.Matrix4(),bounds=new T.Sphere()
 const onScreen=(x,z,r,y=1)=>{
   bounds.center.set(x,y+floor,-z)
   bounds.radius=r
   return frustum.intersectsSphere(bounds)
 }
 terrain.add(banner(city))
 terrain.traverse(obj=>{
   if(obj.isMesh&&obj.material.isMeshPhongMaterial){
     obj.castShadow=obj.receiveShadow=true
   }
 })
 scene.add(terrain)
 return {terrain,climate,mirror,get hasRides(){return fleet.loaded},reflect(cam,t){if(sea)mirror.capture(cam,t,sea.water.mesh.position.y,[sea.water.mesh])},dispose(){
    grove.dispose();fleet.dispose();mirror?.dispose();climate.destroy()
  },animate(p,t,g,camera){
  camera.updateMatrixWorld()
  frustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  climate.update(p,g.t,prefs.weather==='local'||!prefs.weather?initial:prefs.weather)
  grove.update(p,g.t,onScreen,camera.rotation.y)
  fleet.update(p,g,g.t,onScreen)
  traffic.update(t)
  sea?.animate(t)
 }}
}

