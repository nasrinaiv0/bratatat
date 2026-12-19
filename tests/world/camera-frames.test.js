import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {decodeFrame,cameraFrame,frameBank} from '../../src/ar/frames.js'
import {mount,alignVisor,decodeKit,reloadPose} from '../../src/ar/kit.js'
import {viewRig} from '../../src/rendering/first-person.js'
import {release} from '../../src/world/stream.js'
import {blaster} from '../../models.js'

async function bytes(name){
 const file=await readFile(new URL('../../public/'+name,import.meta.url))
 return file.buffer.slice(file.byteOffset,file.byteOffset+file.length)
}
const kit=await decodeKit(await bytes('camera-kit.glb'))
const name=(n,high)=>(high?'camera-frame-':'camera-lite-')+n+'.glb'

test('all fourteen Blender batches decode, fit the mobile budget and have matching sockets',async t=>{
 let total=0
 const rig=viewRig(),camera=new T.PerspectiveCamera(52,2,.01,100)
 for(let base=0;base<7;base++){
   const gun={id:base,base,tier:2,skin:0}
   const mounts=[]
   for(const detail of [true,false]){
     const data=await bytes(name(base,detail))
     total+=data.byteLength
     const geometry=await decodeFrame(data,base,detail)
     const tri=geometry.index.count/3
     assert.ok(tri>1900&&tri<=(detail?8200:3000))
     assert.ok(geometry.attributes.position.array.every(Number.isFinite))
     assert.ok(geometry.attributes.normal.array.every(Number.isFinite))
     assert.ok(geometry.attributes.color.array.every(n=>n>=0&&n<=1))
     assert.equal(!!geometry.attributes.uv,detail)
     const fallback=blaster(gun,{},detail,{arena:true})
     const old=fallback.children.reduce((n,o)=>n+o.geometry.index.count/3,0)
     t.diagnostic(name(base,detail)+' '+tri+' triangles, previous '+old)
     assert.ok(tri<old)
     release(fallback)
     for(const extra of [false,true]){
       const mods={scope:extra,laser:extra,silencer:extra}
       const model=cameraFrame(geometry,gun,mods,detail,false)
       assert.ok(model.userData.baked)
       assert.equal(model.children.length,extra?5:1)
       assert.equal(model.children[0].geometry.attributes.color.normalized,true)
       model.scale.setScalar((base===5?.69:1.13)/model.userData.width)
       const visor=mount(model,gun,mods,detail,false,kit)
       const tip=rig(model,camera,800,400,400,200,{x:.08,y:-.24,z:-1.1,roll:-.18})
       visor.animate(1,reloadPose(0,base))
       alignVisor(model,visor.socket,1,tip,camera,800,400)
       const xy=model.localToWorld(visor.socket.clone()).project(camera)
       assert.ok(Math.hypot(xy.x*400,xy.y*200)<.01)
       const active=[...model.userData.tip.toArray(),...visor.socket.toArray(),tip.x,tip.y]
       if(detail)mounts.push(active)
       else assert.deepEqual(active,mounts[+extra])
       const ray=new T.Raycaster()
       ray.setFromCamera(new T.Vector2(),camera)
       const first=ray.intersectObject(model).find(hit=>!hit.object.material.transparent)
       assert.ok(!first,'an opaque mesh obstructs the sight')
       release(model)
     }
     const original=geometry.attributes.color.array.slice()
     const a=cameraFrame(geometry,gun,{},detail,false)
     const b=cameraFrame(geometry,{...gun,skin:21,h:222,accent:106},{},detail,false)
     assert.notDeepEqual(a.children[0].geometry.attributes.color.array,b.children[0].geometry.attributes.color.array)
     assert.deepEqual(geometry.attributes.color.array,original)
     release(a);release(b);geometry.dispose()
   }
 }
 assert.ok(total<1000000)
})

test('a delayed asset can never install after the match has closed',async()=>{
 const prior=globalThis.window
 globalThis.window={brAssets:{}}
 try{
   let send,changes=0,requests=0
   const bank=frameBank(()=>changes++,()=>{
     requests++
     return new Promise(resolve=>{send=resolve})
   })
   bank.get(2,true);bank.get(2,true)
   assert.equal(requests,1)
   bank.dispose()
   send(new Response(await bytes(name(2,true))))
   await new Promise(resolve=>setImmediate(resolve))
   assert.equal(bank.get(2,true),undefined)
   assert.equal(requests,1)
   assert.equal(changes,0)
 }finally{
   if(prior===undefined)delete globalThis.window
   else globalThis.window=prior
 }
})
