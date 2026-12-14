import { ChevronLeft, ChevronRight, Cable, Coffee, ShieldCheck, BatteryCharging, Check, BadgeCheck } from 'lucide'
import { stations } from './patrol.js'
import { spin,previewSurface } from '../../view3d.js'
import { stats } from '../../rules.js'

const serviceIcons={supply:Cable,armor:ShieldCheck,cafe:Coffee,mini:BatteryCharging}
export const shields=[
 {name:'Rose',color:'#ff6678',price:0},
 {name:'Lagoon',color:'#54e9ff',price:80},
 {name:'Lemon',color:'#efff60',price:80},
 {name:'Orchid',color:'#e3a9ff',price:80}
]
export function purchase(state,type,id,price){
 if(!['owned','shields','ownedDrones'].includes(type)||!Number.isSafeInteger(price)||price<0||!Number.isInteger(id)||id<0)return false
 const list=state[type]??=[0]
 if(list.includes(id))return true
 if(!Number.isFinite(state.coins)||state.coins<price)return false
 state.coins-=price
 list.push(id)
 return true
}
export function shopPanel({dialog,pop,close,state,save,toast,icon,coin,cue,modelBox,tierTag,loadout,collection},visit){
 const {shop,gun,drone,apply,service,wait}=visit
 const type=shop.type,station=stations[type]
 const armor=type==='armor',supply=type==='supply'
 const catalog=supply?collection.filter(g=>g.base===gun.base):null
 let index=supply?catalog.indexOf(gun):armor?state.shieldTint||0:0
 const surface=armor?null:previewSurface()
 let stop=null,ready=!wait,active=gun
 const previous=icon(ChevronLeft,20),next=icon(ChevronRight,20)
 const controls=!!catalog||armor
 const body=`<section class="terminal" style="--accent:${shop.accent}">
  <div class="merch">
   <div class="stock"></div>
   ${controls?`<button class="square" aria-label="Previous item" id="prev-item">${previous}</button>
   <button class="square" aria-label="Next item" id="next-item">${next}</button>`:''}
   <small class="shelf-count"></small>
  </div>
  <aside>
   <div class="balance"><small>${station.title}</small><strong>${coin}<span></span></strong></div>
   <div class="item"></div>
   <button class="primary wide" id="acquire"></button>
   <button class="secondary wide" id="resupply">${icon(serviceIcons[type],18)} ${ready?station.service:'Ready in '+Math.ceil(wait/1000)+'s'}</button>
   <small>${visit.progress||'Offline • Services refresh every 30 seconds'}</small>
  </aside></section>`
 pop('terminal',shop.name,body)
 const $=sel=>dialog.querySelector(sel)
 const preview=$('.stock'),buy=$('#acquire'),refill=$('#resupply')
 refill.disabled=!ready
 const show=()=>{
  const g=catalog?.[index]||gun,skin=shields[index]
  const spec=stats(g.id)
  const current=armor?(state.shieldTint||0)===index:active.id===g.id
  const owned=armor?index===0||state.shields?.includes(index):state.owned.includes(g.id)
  const price=armor?skin.price:g.price
  $('.balance span').textContent=state.coins.toLocaleString('en-US')
  $('.shelf-count').textContent=controls?`${index+1} / ${armor?shields.length:catalog.length}`:'Equipped'
  if(armor){
    preview.innerHTML=`<div class="shield-preview" style="color:${skin.color}">${icon(ShieldCheck,86)}<div><i></i></div></div>`
    $('.item').innerHTML=`<h3>${skin.name}</h3><p>Shield meter color • Cosmetic</p>`
  }else {
    stop?.()
    preview.innerHTML=modelBox(g)
    stop=spin(preview.querySelector('.display'),g,loadout(g),state.motion,null,surface)
    $('.item').innerHTML=supply?`${tierTag(g)}<h3>${g.name} • ${g.finish||'Original'}</h3><p>${spec.damage} power · ${spec.capacity} energy · ${spec.interval} ms</p>`:`<h3>${type==='mini'?drone:'Fresh brew'}</h3><p>${type==='mini'?'Recall your companion for an instant recharge.':'Refresh your operator ability for this run.'}</p>`
  }
  buy.hidden=!controls
  buy.disabled=current
  buy.innerHTML=current?icon(BadgeCheck,17)+' Equipped':owned?'Equip':`Unlock & equip ${coin} ${price}`
  buy.onclick=()=>{
    if(buy.disabled||!controls)return
    if(!owned&&!purchase(state,armor?'shields':'owned',armor?index:g.id,price))return toast('Earn more coins in Drone Rush')
    if(armor)state.shieldTint=index
    else {
     // Keep the backup distinct after equipping a finish of the second weapon.
     if(state.reserve%7===g.base)state.reserve=state.gun
     active=g
     state.gun=g.id
     apply(g)
    }
    save();cue('win');show()
  }
 }
 if(controls)for(const [selector,delta] of [['#prev-item',-1],['#next-item',1]]){
  $(selector).onclick=()=>{
   const length=catalog?.length||shields.length
   index=(index+delta+length)%length
   cue('tap');show()
  }
 }
 refill.onclick=()=>{
   if(!ready||!service())return
   ready=false;refill.disabled=true
   refill.innerHTML=icon(Check,18)+' '+station.reward
   cue('scan')
   close()
 }
 show()
 return ()=>{stop?.();stop=null;surface?.dispose();surface?.forceContextLoss()}
}
