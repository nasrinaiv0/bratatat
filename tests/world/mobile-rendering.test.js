import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {packRigid} from '../../src/rendering/rig-buffer.js'
import {stripRanges} from '../../src/world/strips.js'
import {graphics,frameMeter,lastPerformance,clearPerformance} from '../../graphics.js'
import {decodeBytes} from '../../assets.js'
import {blaster} from '../../models.js'
import {gloves} from '../../src/ar/hands.js'
import {irradiance} from '../../src/ar/light.js'
import {frameCorners,markerPose,tagWindow} from '../../src/ar/marker.js'

test('Rigid packing keeps colour, UV and lighting seams as distinct vertices',()=>{
 const g=new T.BufferGeometry()
 const attr=(name,list)=>g.setAttribute(name,new T.Float32BufferAttribute(list.flat(),list[0].length))
 attr('position',Array(6).fill([.000001,2,3]))
 attr('normal',[[1,0,0],[1,0,0],[1,0,0],[0,-1,0],[1,0,0],[1,0,0]])
 attr('color',[[.1,.9,0],[.1,.9,0],[.1,.8,0],[.1,.9,0],[.1,.9,0],[.1,.9,0]])
 attr('uv',[[1,0],[1,0],[1,0],[1,0],[0,0],[1,0]])
 packRigid(g)
 assert.deepEqual([...g.index.array],[0,0,1,2,3,0])
 assert.equal(g.attributes.position.getX(0),Math.fround(.000001))
 assert.equal(g.attributes.normal.getY(2),-1)
 assert.ok(Math.abs(g.attributes.color.getY(1)-.8)<.00001)
 assert.equal(g.attributes.uv.getX(3),0)
 const index=g.index
 assert.equal(packRigid(g).index,index)
})

test('Compact first-person geometry stays within mobile vertex and index budgets',t=>{
 function storage(group){
   let total=0
   group.traverse(m=>{
     if(!m.geometry)return
     const {attributes,index}=m.geometry
     total+=index.array.byteLength
     for(const attribute of Object.values(attributes))total+=attribute.array.byteLength
     m.geometry.dispose()
     m.material.map?.dispose()
     m.material.dispose()
   })
   return total
 }
 const rig=detail=>blaster({base:0,tier:2},{},detail)
 const compact=storage(rig(false)),full=storage(rig(true)),hands=storage(gloves(false))
 t.diagnostic(JSON.stringify({compact,full,hands}))
 assert.ok(compact<480000&&full<1100000&&hands<125000)
 assert.ok(compact<full*.5)
})

test('Street ranges follow camera turns, translations and separate shadow views',()=>{
 const g=new T.BufferGeometry(),positions=[],indices=[]
 for(const z of [16,-32,32,-16]){
   const k=positions.length/3
   positions.push(-1,0,z,1,0,z,0,1,z)
   indices.push(k,k+1,k+2)
 }
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setIndex(indices)
 g.computeBoundingBox()
 const trim=stripRanges(g),world=new T.Matrix4()
 const eye=new T.PerspectiveCamera(55,1.5,.1,50)
 const shadow=new T.OrthographicCamera(-5,5,5,-5,.1,20)
 shadow.position.z=40
 const visible=camera=>{
   camera.updateMatrixWorld()
   trim(camera,world)
   const {start,count}=g.drawRange
   return Array.from(g.index.array.slice(start,start+count))
 }
 assert.deepEqual(visible(eye),[3,4,5,9,10,11])
 assert.deepEqual(visible(shadow),[6,7,8])
 eye.rotation.y=Math.PI
 assert.deepEqual(visible(eye),[0,1,2,6,7,8])
 world.makeTranslation(100,0,0)
 assert.deepEqual(visible(eye),[])
 world.makeTranslation(0,0,-50)
 assert.deepEqual(visible(eye),[])
 assert.deepEqual(g.index.array.slice().sort(),new Uint16Array(indices))
})

test('Cropped QR results retain the complete frame projection, including misses',()=>{
 for(const [cx,cy] of [[320,160],[385,144],[158,101],[473,229]]){
   const square={topLeftCorner:{x:cx-42,y:cy-42},topRightCorner:{x:cx+42,y:cy-42},
     bottomRightCorner:{x:cx+42,y:cy+42},bottomLeftCorner:{x:cx-42,y:cy+42}}
   const w=tagWindow(square,640,320),full=markerPose(square,640,320)
   assert.ok(full&&w.width*w.height<640*320*.3)
   assert.ok(w.x>=0&&w.y>=0&&w.x+w.width<=640&&w.y+w.height<=320)
   const local=frameCorners(square,-w.x,-w.y)
   assert.deepEqual(markerPose(frameCorners(local,w.x,w.y),640,320),full)
   assert.equal(Math.abs(full.ray.x)<=2,cx===320)
 }
})

test('Light meter retains a broad direction and colour without retaining pixels',()=>{
 const pixels=new Uint8ClampedArray(48*4)
 const dark=irradiance(pixels)
 for(let i=0;i<24;i++)if(i%8>=4)pixels.set([255,243,143,255],4*i)
 const lit=irradiance(pixels)
 assert.ok(lit.x>dark.x&&lit.y>dark.y&&lit.sky>lit.ground)
 assert.ok(lit.warmth>0&&lit.brightness>dark.brightness)
 assert.ok(Object.values(lit).every(Number.isFinite))
})

test('Transient overload backs off quickly, recovers gradually and respects fixed quality',()=>{
 const device={thermal:0}
 const auto=graphics({graphics:'High'},device,{})
 const fixed=graphics({graphics:'High',adaptive:false},device,{})
 for(const t of [100,275,450,625]){auto.observe(t);fixed.observe(t)}
 assert.equal(auto.current.detail,2)
 assert.equal(auto.factor,.7)
 assert.equal(fixed.current.detail,3)
 for(let i=1;i<=288;i++)auto.observe(625+i*1000/60)
 assert.equal(auto.current.detail,2)
 for(let i=289;i<=1600;i++)auto.observe(625+i*1000/60)
 assert.equal(auto.current.detail,3)
 assert.equal(auto.factor,1)
 device.thermal=4
 fixed.observe(30000)
 assert.equal(fixed.current.detail,0)
 assert.equal(fixed.limit,30)
})

test('Standalone decoder preserves binary data in modern and older WebViews',()=>{
 const text=Buffer.from(Array.from({length:256},(_,i)=>i)).toString('base64')
 const native=Uint8Array.fromBase64
 try{
   for(const method of [native,undefined]){
     Uint8Array.fromBase64=method
     assert.deepEqual([...decodeBytes(text)],Array.from({length:256},(_,i)=>i))
   }
 }finally{Uint8Array.fromBase64=native}
})

test('A loaded renderer falls back to 30 Hz and recovers after sustained headroom',()=>{
 const q=graphics({graphics:'Medium',fps:60},{},{})
 for(let t=100;t<=2100;t+=200)q.observe(t)
 assert.equal(q.current.detail,0)
 assert.equal(q.limit,30)
 assert.equal(q.factor,.62)
 assert.equal(q.ready(2200),true)
 assert.equal(q.ready(2217),false)
 assert.equal(q.ready(2234),true)
 for(let t=2100;t<=45000;t+=1000/q.limit)q.observe(t)
 assert.equal(q.limit,60)
})

test('The local FPS summary excludes pauses and can be cleared',()=>{
 const meter=frameMeter()
 for(let i=0;i<=19;i++)meter.sample(i*20)
 meter.suspend()
 meter.sample(55000)
 meter.sample(55120)
 meter.finish({width:844,height:390},{current:{name:'Low'}})
 assert.deepEqual(lastPerformance,{frames:20,seconds:.5,fps:40,p95:20,width:844,height:390,preset:'Low'})
 clearPerformance()
 assert.equal(lastPerformance,undefined)
})
