// The Blender source and runtime share the same original seven meshes.
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {Scene} from 'three'
import {validateBytes} from 'gltf-validator'
import {mkdirSync,writeFileSync} from 'node:fs'
import {blaster} from '../models.js'
import {finish} from '../finishes.js'
globalThis.FileReader=class{
 async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend()}
}
const scene=new Scene()
for(let base=0;base<7;base++){
 const body=blaster({id:base,base,tier:2,skin:0,...finish(base,0)},{scope:base===3},true)
 body.name='Frame '+(base+1)
 body.scale.setScalar(.0025)
 body.position.set(base<4?-1.08:1.08,base<4?1.35-base*.9:1.02-(base-4)*1.02,0)
 body.rotation.set(.17,-.36,.07)
 body.userData={}
 for(const m of body.children)m.material.map=null
 scene.add(body)
}
mkdirSync('artifacts',{recursive:true})
const bytes=Buffer.from(await new GLTFExporter().parseAsync(scene,{binary:true}))
const {issues}=await validateBytes(bytes)
if(issues.numErrors)throw Error(JSON.stringify(issues.messages.filter(m=>m.severity===0).slice(0,3)))
writeFileSync('artifacts/frames.glb',bytes)
console.log(scene.children.length,'frames,',bytes.length,'bytes,',issues.numErrors,'errors,',issues.numWarnings,'warnings')
