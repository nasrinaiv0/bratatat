import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {readFile} from 'node:fs/promises'

async function elevation(city,position,look,region){
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
 const bytes=await readFile(new URL('../../public/world/'+city+'/skyline.glb',import.meta.url))
 const packed=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)
 const {scene}=await loader.parseAsync(packed,'')
 scene.position.y=-1.72
 scene.updateMatrixWorld(true)
 const cam=new T.PerspectiveCamera(55,16/9,.041,870)
 cam.position.set(...position)
 cam.lookAt(...look)
 cam.updateMatrixWorld()
 const rc=new T.Raycaster(),hits={}
 for(let x=region[0];x<=region[2];x+=5){
   for(let y=region[1];y<=region[3];y+=5){
     rc.setFromCamera({x:x/480-1,y:1-y/270},cam)
     const first=rc.intersectObject(scene,true)[0]
     const key=first?.object.material.name||'sky'
     hits[key]=(hits[key]||0)+1
   }
 }
 return hits
}

test('BGC southern approach exposes glass between structural piers',async t=>{
 const hits=await elevation('bgc',[3.67,.05,22],[-17.72,10.84,-22.16],[520,57,636,128])
 t.diagnostic(JSON.stringify(hits))
 assert.ok(hits.Curtain>120)
})
test('Davao market skyline has window panels at street eye level',async t=>{
 const hits=await elevation('davao',[-3.27,-.04,6.01],[21,4.24,-13.2],[313,80,474,160])
 t.diagnostic(JSON.stringify(hits))
 assert.ok(hits.Curtain>190)
})
