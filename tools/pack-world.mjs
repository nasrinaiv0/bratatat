// Optimize only the current Blender export. Rebuilding a single neighborhood
// never overwrites a sibling's shipped files.
import { NodeIO, Logger } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, prune, weld, meshopt, textureCompress } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises'
import { validateBytes } from 'gltf-validator'
import sharp from 'sharp'

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready])
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
 .registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder})
const inputs=process.argv.slice(2)
if(!inputs.length)throw Error('Specify an exported district name')
for(const zone of inputs){
 if(!/^(davao|bgc|shared|equipment|titan)$/.test(zone))throw Error(zone)
 const source='.world-build/'+zone, output='public/world/'+zone
 await mkdir(output,{recursive:true})
 const list=[]
 for(const path of (await readdir(source)).filter(f=>f.endsWith('.glb')).sort()){
   const raw=await readFile(source+'/'+path)
   const checks=await validateBytes(new Uint8Array(raw),{maxIssues:8})
   if(checks.issues.numErrors)throw Error(path+' '+JSON.stringify(checks.issues.messages))
   const doc=await io.readBinary(raw)
   doc.setLogger(new Logger(Logger.Verbosity.ERROR))
   await doc.transform(dedup(),prune(),weld(),
    textureCompress({encoder:sharp,targetFormat:'webp',quality:93}),
    meshopt({encoder:MeshoptEncoder,level:'high',quantizePosition:16,quantizeTexcoord:16,quantizeColor:8}))
   const packed=await io.writeBinary(doc)
   const test=await io.readBinary(packed)
   const meshes=test.getRoot().listMeshes()
   let triangles=0
   for(const mesh of meshes)for(const prim of mesh.listPrimitives()){
      const coords=prim.getAttribute('POSITION')
      if(!coords||!coords.getCount()||!coords.getArray().every(Number.isFinite))throw Error('Bad mesh in '+path)
      triangles+=(prim.getIndices()||coords).getCount()/3
   }
   if(!triangles||!Number.isInteger(triangles))throw Error('Empty or corrupt asset '+path)
   await writeFile(output+'/'+path,packed)
   list.push({path,meshes:meshes.length,triangles,bytes:packed.length,source:raw.length})
 }
 console.table(list)
 await mkdir('docs/assets',{recursive:true})
 await writeFile('docs/assets/'+zone+'.json',JSON.stringify(list,null,2)+'\n')
}
