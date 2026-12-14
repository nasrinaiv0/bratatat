import test from 'node:test'
import assert from 'node:assert/strict'
import {bindAction,bindMenuAction} from '../../src/input/action.js'

test('independent button presses ignore pointer-generated clicks and preserve keyboard activation',()=>{
 const button=new EventTarget()
 const controller=new AbortController()
 const send=(type,props={})=>button.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),props))
 let count=0
 bindAction(button,()=>count++,controller.signal)
 for(const id of [2,3,4]){
   assert.equal(send('pointerdown',{button:0,pointerType:'touch',pointerId:id,isPrimary:false}),false)
 }
 assert.equal(count,3)
 send('click',{detail:1})
 send('click',{detail:1,pointerType:'touch'})
 send('click',{detail:0,pointerType:'touch'})
 send('pointerdown',{button:2,pointerType:'mouse'})
 assert.equal(count,3)
 send('click',{detail:0})
 send('pointerdown',{button:0,pointerType:'mouse'})
 send('click',{detail:1,pointerType:'mouse'})
 assert.equal(count,5)
 button.disabled=true
 send('pointerdown',{button:0,pointerType:'touch'})
 button.disabled=false
 controller.abort()
 send('click',{detail:0})
 send('pointerdown',{button:0,pointerType:'touch'})
 assert.equal(count,5)
})

test('menus wait for primary click and confirm secondary taps on release',()=>{
 const button=new EventTarget()
 const doc={elementFromPoint:x=>x<44?button:null}
 button.ownerDocument=doc
 button.contains=target=>target===button
 const send=(name,id,primary,x=20)=>button.dispatchEvent(Object.assign(new Event(name),{
  pointerType:'touch',pointerId:id,isPrimary:primary,detail:1,clientX:x,clientY:20
 }))
 let opens=0
 bindMenuAction(button,()=>opens++)
 send('pointerdown',1,true)
 send('pointerup',1,true)
 assert.equal(opens,0)
 // A Chromium click has isPrimary=false even for the first finger.
 send('click',1,false)
 assert.equal(opens,1)
 send('pointerdown',2,false)
 send('pointerup',2,false)
 assert.equal(opens,2)
 send('click',2,false)
 assert.equal(opens,2)
 send('pointerdown',3,false)
 send('pointerup',3,false,72)
 assert.equal(opens,2)
})
