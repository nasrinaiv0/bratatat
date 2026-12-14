import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {markSurface} from '../../src/rendering/objects.js'
import {unpack,release} from '../../src/world/stream.js'
import {fleet} from '../../src/traffic/flow.js'
import {signalSites} from '../../src/traffic/routes.js'
import {districts} from '../../districts.js'
import {decor} from '../../streets.js'
import {sessionZone,stages} from '../../src/missions/scenario.js'

async function inspect(file){
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
 const buffer=await readFile(new URL('../../public/world/shared/'+file+'.glb',import.meta.url))
 const {scene}=await loader.parseAsync(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength),'')
 scene.updateMatrixWorld(true)
 const result={}
 for(const g of scene.children){
   const bounds=new T.Box3().setFromObject(g)
   const size=bounds.getSize(new T.Vector3())
   const info={bounds,size,triangles:0,codes:new Set()}
   g.traverse(n=>{
     if(!n.isMesh)return
     const geometry=markSurface(unpack(n),n.material)
     const surface=geometry.getAttribute('finishID')
     assert.equal(surface.count,geometry.getAttribute('position').count)
     assert.ok(surface.array.every(s=>s===surface.array[0]))
     info.codes.add(surface.array[0])
     info.triangles+=geometry.index.count/3
     geometry.dispose()
   })
   result[g.name]=info
 }
 release(scene)
 return result
}

test('Compressed tropical meshes retain curved foliage, surface IDs and LOD order',async()=>{
 const kit=await inspect('plants')
 for(const name of ['Palm','RainTree']){
   const v=kit[name]
   assert.ok(v.size.y>5&&v.size.y<9)
   assert.ok(v.size.x>3&&v.size.z>3)
   assert.ok(v.codes.has(6)&&v.codes.has(7))
   assert.ok(v.triangles>kit[name+'Mid'].triangles*3)
   assert.ok(kit[name+'Mid'].triangles>kit[name+'Low'].triangles)
   assert.ok(Math.abs(kit[name+'B'].size.y-v.size.y)>.1)
 }
 for(const id of ['Grass','Vine','Shrub'])assert.ok(kit[id].codes.has(7))
 assert.ok(kit.Vine.bounds.min.y<-.4&&kit.Grass.size.y<.6)
 assert.ok(kit.Lamp.size.y>6&&kit.Lamp.codes.has(8))
 for(const id of ['SignalHead','SignalPole']){
   const near=kit[id],far=kit[id+'Low']
   assert.ok(near.triangles>far.triangles*2)
   assert.ok(Math.abs(near.bounds.max.y-far.bounds.max.y)<.08)
   assert.ok(near.codes.has(4))
 }
})

test('Fleet body clearances, tire radii, variants and finishes survive mesh compression',async()=>{
 const kit=await inspect('vehicles')
 for(const {name,length,width,height,axles:[dx,dz,r]} of fleet){
   const {size,bounds,codes,triangles}=kit[name]
   assert.ok(size.z>length*.88&&size.z<length*1.11,name)
   assert.ok(size.x>=width*.91&&size.x<width+.65,name)
   assert.ok(bounds.max.y>=height*.9&&bounds.max.y<height+.41,name)
   assert.ok(dz+r<length*.5&&dx<=width*.5,name)
   assert.ok(kit[name+'Low'].triangles<triangles,name)
   for(const id of [1,2,3,4,5])assert.ok(codes.has(id),name+' material '+id)
 }
 for(const name of ['Pulse','Comet','Harana','Tamaraw'])assert.ok(kit[name].triangles>500)
 assert.ok(kit.Wheel.triangles>kit.WheelMid.triangles&&kit.WheelMid.triangles>kit.WheelLow.triangles)
 for(const id of ['Wheel','WheelMid','WheelLow'])assert.ok(Math.abs(kit[id].size.y-2)<.016)
})

for(const city of [districts.palma,districts.prism]){
 test(city.id+' mission objects leave permanent street fixtures clear',()=>{
   for(const stage of Object.keys(stages)){
     const scene=sessionZone(city,{flow:{stage}})
     for(const item of scene.cover||[]){
       const clash=city.urban.walls.find(([x,z,w,d,base,top])=>
         top>.2&&base<item.top&&Math.abs(x-item.x)<(w+item.width)/2+.08&&Math.abs(z-item.z)<(d+item.depth)/2+.08)
       assert.ok(!clash,[stage,item.kind,item.x,item.z,clash].join(' '))
     }
   }
 })
 test(city.id+' traffic hardware faces each lane and leaves the roadway clear',()=>{
   const all=signalSites(city)
   assert.equal(all.length,36)
   for(let i=0;i<9;i++){
     const sites=all.filter(s=>s.node===i)
     assert.equal(sites.filter(s=>s.axis===0).length,2)
     assert.equal(sites.filter(s=>s.axis===1).length,2)
     for(const s of sites){
       assert.ok(Math.abs(Math.hypot(s.lampX-s.x,s.lampZ-s.z)-s.arm)<.001)
       const x=(s.node%3-1)*city.urban.span,z=(Math.floor(s.node/3)-1)*city.urban.span
       assert.ok(Math.abs((s.lampX-x)*s.dz-(s.lampZ-z)*s.dx-1.56)<.001)
       assert.ok((s.lampX-x)*s.dx+(s.lampZ-z)*s.dz>4)
     }
   }
 })
 test(city.id+' planted beds cover the street without overlapping a streetlight base',()=>{
   const u=city.urban
   for(const [x,z] of u.trees)for(const [a,b] of u.poles)assert.ok(Math.hypot(x-a,z-b)>1.2)
   for(const key of ['Shrub','Grass','Vine']){
     assert.ok(u.planting[key].length>=4)
     for(const row of u.planting[key])assert.ok(row.length===5&&row.every(Number.isFinite)&&row[3]>0&&row[4]>0)
   }
 })
}
test('All twenty neighbourhood layouts have deterministic terrain dressing and spacing',()=>{
 const districtsWithRoads=Object.values(districts).filter(city=>!city.bridge&&!city.urban)
 assert.equal(districtsWithRoads.length,20)
 for(const zone of districtsWithRoads){
   const data=decor(zone)
   assert.deepEqual(data,decor(zone))
   const all=[...data.trees,...data.poles]
   assert.ok(data.trees.length>8)
   for(let j=0;j<all.length;j++){
     const [x,y]=all[j]
     for(const [a,b] of all.slice(0,j))assert.ok(Math.hypot(x-a,y-b)>=5.5)
   }
 }
})

test('District markings share the triangulated road plane after compression',async()=>{
 for(const city of ['davao','bgc']){
   const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
   // This geometry regression needs no image decoder in Node. The browser
   // suite separately exercises decoding of every embedded image.
   const data=await readFile(new URL('../../public/world/'+city+'/streets.glb',import.meta.url))
   const length=data.readUInt32LE(12)
   const doc=JSON.parse(data.subarray(20,20+length))
   doc.materials=doc.materials.map(({name})=>({name}))
   const geometryOnly=Buffer.from(data)
   geometryOnly.fill(32,20,20+length)
   geometryOnly.write(JSON.stringify(doc),20,length)
   const {scene}=await loader.parseAsync(geometryOnly.buffer.slice(geometryOnly.byteOffset,geometryOnly.byteOffset+geometryOnly.length),'')
   scene.updateMatrixWorld(true)
   let min=Infinity,max=-Infinity,paint=0,tar=0
   scene.traverse(n=>{
     if(!n.isMesh||n.material.name!=='Asphalt')return
     const road=unpack(n)
     const {position,color}=road.attributes
     for(let i=0;i<position.count;i++){
       const y=position.getY(i)
       min=Math.min(min,y);max=Math.max(max,y)
       if(color.getY(i)>.34)paint++
       else tar++
     }
     road.dispose()
   })
   release(scene)
   assert.ok(paint>100&&tar>100,city+' inlay '+paint+'/'+tar)
   assert.ok(max-min<.005,city+' elevation spread '+(max-min))
 }
})
