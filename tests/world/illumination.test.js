import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector2} from 'three'
import {advanceFront} from '../../src/rendering/clouds.js'
import {titanModel} from '../../titan-model.js'
import {release} from '../../src/world/stream.js'

test('Cloud motion integrates velocity without resetting the sky at a preset change',()=>{
 const a=new Vector2(),b=new Vector2()
 advanceFront(a,10,.2)
 for(let i=0;i<600;i++)advanceFront(b,1/60,.2)
 assert.ok(a.distanceTo(b)<1e-11)
 const old=a.clone()
 advanceFront(a,0,1)
 assert.deepEqual(a,old)
 advanceFront(a,.1,1)
 assert.ok(a.distanceTo(old)<.01&&a.distanceTo(old)>.009)
})

test('Titan joints cast shadows at both detail levels and luminous effects never occlude',()=>{
 for(const simple of [false,true]){
   const root=titanModel(simple)
   let solid=0,fx=0
   root.traverse(o=>{
     if(!o.isMesh)return
     if(o.material.isMeshStandardMaterial||o.material.isMeshPhongMaterial){
       assert.ok(o.castShadow&&o.receiveShadow)
       solid++
     }else{
       assert.equal(o.castShadow,false)
       fx++
     }
   })
   assert.ok(solid>=6&&fx>=2)
   release(root)
 }
})
