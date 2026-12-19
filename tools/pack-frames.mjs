// Keep classes independent. A player needs only their equipped and spare
// bodies, and we can discard these templates without evicting the optics.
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
const sourceDir=process.argv[2]||'artifacts'
let input=0,output=0,tris=0
for(const detail of [true,false])for(let i=0;i<7;i++){
 const name=(detail?'camera-frame-':'camera-lite-')+i+'.glb'
 const source=await readFile(join(sourceDir,name))
 const {issues}=await validateBytes(source)
 if(issues.numErrors)throw Error(JSON.stringify(issues.messages.slice(0,5)))
 const doc=await io.readBinary(source)
 doc.setLogger(new Logger(Logger.Verbosity.ERROR))
 const faces=doc.getRoot().listMeshes()[0].listPrimitives()[0].getIndices().getCount()/3
 await doc.transform(dedup(),prune(),weld(),
   meshopt({encoder:MeshoptEncoder,level:'high',quantizePosition:14,quantizeNormal:10,quantizeColor:8}))
 const bytes=await io.writeBinary(doc)
 const decoded=(await io.readBinary(bytes)).getRoot()
 const mesh=decoded.listNodes().find(o=>o.getName()===(detail?'Frame':'Lite')+i)?.getMesh()
 if(mesh?.listPrimitives().length!==1)throw Error('Missing batch '+name)
 const [batch]=mesh.listPrimitives(),n=batch.getIndices().getCount()/3
 if(!batch.getAttribute('COLOR_0')||!batch.getAttribute('NORMAL')||n>(detail?8500:3100)||n!==faces||bytes.length>185000)
   throw Error('Unexpected topology, size or missing attribute for '+name)
 console.log(name,n,'triangles',source.length,'→',bytes.length,'bytes')
 await writeFile(join('public',name),bytes)
 input+=source.length;output+=bytes.length;tris+=n
}
console.log(tris,'triangles,',input,'→',output,'bytes,',((1-output/input)*100).toFixed(2)+'% smaller')
