// node tools/pack-camera.mjs kit|frames|drone|hands|all [Blender output folder]
// Check topology and byte budgets on the decoded product, not just the input.
import {NodeIO,Logger} from '@gltf-transform/core'
import {ALL_EXTENSIONS} from '@gltf-transform/extensions'
import {dedup,prune,weld,meshopt} from '@gltf-transform/functions'
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer'
import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {validateBytes} from 'gltf-validator'

await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready])
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
 .registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder})
const sourceDir=process.argv[3]||'artifacts',group=process.argv[2]||'kit'
let input=0,output=0,tris=0
async function pack(name,budgets,limit){
 const file='camera-'+name+'.glb'
 const source=await readFile(join(sourceDir,file))
 const {issues}=await validateBytes(source)
 if(issues.numErrors)throw Error(JSON.stringify(issues.messages.slice(0,5)))
 const doc=await io.readBinary(source)
 doc.setLogger(new Logger(Logger.Verbosity.ERROR))
 const faces=doc.getRoot().listMeshes().reduce((n,m)=>n+m.listPrimitives()[0].getIndices().getCount()/3,0)
 await doc.transform(dedup(),prune(),weld(),
   meshopt({encoder:MeshoptEncoder,level:'high',quantizePosition:14,quantizeNormal:10,quantizeColor:8}))
 const bytes=await io.writeBinary(doc)
 const decoded=(await io.readBinary(bytes)).getRoot()
 let count=0
 for(const [key,budget] of Object.entries(budgets)){
   const mesh=decoded.listNodes().find(o=>o.getName()===key)?.getMesh()
   if(mesh?.listPrimitives().length!==1)throw Error('Missing batch '+key)
   const [batch]=mesh.listPrimitives(),n=batch.getIndices().getCount()/3
   if(!batch.getAttribute('COLOR_0')||!batch.getAttribute('NORMAL')||n>budget)
     throw Error('Unexpected geometry or missing baked attribute for '+key)
   count+=n
 }
 if(count!==faces||bytes.length>limit)throw Error('Unexpected topology or size for '+file)
 console.log(file,count,'triangles',source.length,'→',bytes.length,'bytes')
 await writeFile(join('public',file),bytes)
 input+=source.length;output+=bytes.length;tris+=count
}

if(['kit','all'].includes(group))await pack('kit',{Halo:1900,Cell:1800},90000)
if(['drone','all'].includes(group))await pack('drone',{Wisp:5700,WispLite:1150,Rotor:500,RotorLite:170},115000)
if(['hands','all'].includes(group))await pack('glove',{LoomShell:14000,LoomLite:6200},450000)
// Keep the classes independent so only the equipped and spare frames need decoding.
if(['frames','all'].includes(group))for(let i=0;i<7;i++){
 await pack('frame-'+i,{['Frame'+i]:8200},110000)
 await pack('lite-'+i,{['Lite'+i]:3100},46000)
}
if(!input)throw Error('Choose kit, drone, hands, frames or all')
console.log(tris,'triangles,',input,'→',output,'bytes,',((1-output/input)*100).toFixed(2)+'% smaller')
