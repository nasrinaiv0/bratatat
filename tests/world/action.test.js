import test from 'node:test'
import assert from 'node:assert/strict'
import {bindAction} from '../../src/input/action.js'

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
