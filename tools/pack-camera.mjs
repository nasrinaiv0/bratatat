// Pack the two Cycles-baked mobile meshes and check their decoded topology.
import {NodeIO,Logger} from '@gltf-transform/core'
import {ALL_EXTENSIONS} from '@gltf-transform/extensions'
import {dedup,prune,weld,meshopt} from '@gltf-transform/functions'
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer'
import {readFile,writeFile} from 'node:fs/promises'
import {validateBytes} from 'gltf-validator'

await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready])
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
 .registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder})
const source=await readFile('artifacts/camera-kit.glb')
const {issues}=await validateBytes(source)
if(issues.numErrors)throw Error(JSON.stringify(issues.messages.slice(0,5)))
const doc=await io.readBinary(source)
doc.setLogger(new Logger(Logger.Verbosity.ERROR))
await doc.transform(dedup(),prune(),weld(),
 meshopt({encoder:MeshoptEncoder,level:'high',quantizePosition:14,quantizeNormal:10,quantizeColor:8}))
const bytes=await io.writeBinary(doc)
const decoded=(await io.readBinary(bytes)).getRoot()
for(const name of ['Halo','Cell']){
 const mesh=decoded.listNodes().find(o=>o.getName()===name)?.getMesh()
 if(mesh?.listPrimitives().length!==1)throw Error('Missing batch '+name)
 const [primitive]=mesh.listPrimitives(),n=primitive.getIndices().getCount()/3
 if(!primitive.getAttribute('COLOR_0')||!primitive.getAttribute('NORMAL')||n>3000)
   throw Error('Unexpected vertex budget or missing baked color for '+name)
 console.log(name,n,'triangles')
}
console.log(source.length,'bytes to',bytes.length,'bytes')
await writeFile('public/camera-kit.glb',bytes)
