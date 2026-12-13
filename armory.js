import { ArrowLeft, Check, ChevronLeft, ChevronRight, Lock, LayoutGrid, Focus, Volume1, ScanLine, Timer, Orbit, Layers, Gauge, RefreshCw, Zap, ChevronsRight, Boxes, SwatchBook, ArrowLeftRight, Rotate3d, CirclePlus } from 'lucide'
import { stats, speedOf } from './rules.js'
import { focusOf } from './pilots.js'
import { sign } from './emblems.js'
import './armory.css'

// Separate what's being inspected from what's equipped. A scroll or a tap
// on a locked finish must never spend a player's coins.
export function workbench({state,collection,modelBox,weapon,tierTag,loadout,icon,chosen,coin}) {
 let id=state.gun, skins=false
 let selected=[]
 const g=()=>collection[id]
 const wrap=(n,length)=>((n%length)+length)%length
 const has=n=>state.owned.includes(n)
 const arsenal=()=>collection.filter(v=>v.base===g().base).sort((a,b)=>(+has(b.id)-has(a.id))||a.skin-b.skin)
 const rail=()=>skins?arsenal():selected.map(i=>collection[i])
 function open(n=state.gun,paint=false){
   id=n
   skins=paint
   selected=collection.slice(0,7).map(v=>[n,state.gun,state.reserve,...state.owned].find(i=>i%7===v.base)??v.id)
 }
 function pick(n){
   if(!collection[n])return
   id=n
   selected[g().base]=n
 }
 function shift(by){
   const items=rail()
   pick(items[wrap(items.findIndex(v=>v.id===id)+by,items.length)].id)
 }
 function card(v){
   const active=v.id===id,locked=!has(v.id),main=v.id===state.gun
   return `<button class="rack-card" data-a="sample:${v.id}" aria-pressed="${active}" aria-label="Preview ${v.finish||'Original'} ${v.name}" style="--t:${v.color}">
       <span class="rack-gem"></span>${weapon(v)}
       <span class="rack-caption">${skins?v.finish||'Original':v.name}</span>
       ${main||locked||v.id===state.reserve?`<span class="rack-mark ${locked?'lock':''}">${icon(main?Check:locked?Lock:ArrowLeftRight,14)}</span>`:''}
     </button>`
 }
 function attachment(key,label,shape,note){
   const active=loadout(g())[key]
   return `<button data-a="fit:${key}" aria-pressed="${active}" aria-label="${label} · ${note}" title="${note}" class="pin pin-${key}">
    <span>${icon(shape,21)}</span><strong>${label}<small>${active?'Active':'Off'}</small></strong>${icon(active?Check:CirclePlus,16)}
   </button>`
 }
 function html(){
   const v=g(), spec=stats(v.id), equipped=state.gun===v.id
   const reload=(spec.recharge*focusOf(chosen()))/1000
   const row=(ico,label,value,percent)=>`<div class="measure">
    ${icon(ico,19)}<span>${label}</span><b>${value}</b>
    <div><i style="width:${Math.min(100,percent)}%"></i></div>
   </div>`
   return `<section class="studio" aria-label="Armory">
    <div class="studio-top">
     <button class="studio-back" data-a="Play" aria-label="Back to lobby">${icon(ArrowLeft,21)} <b>Armory</b></button>
     <div class="studio-tabs">
      ${[[Boxes,'Models'],[SwatchBook,'Finishes']].map(([ico,label],i)=>`<button data-a="shelf:${i}" aria-pressed="${!!i===skins}">${icon(ico,19)}${label}</button>`).join('')}
     </div>
     <div class="studio-links">
      <button class="locker" data-a="browse" aria-label="Browse all models and finishes" title="Search collection">${icon(LayoutGrid,20)} <span>Collection</span></button>
      <button class="balance" data-a="wallet" aria-label="${state.coins} coins">${coin}${state.coins.toLocaleString('en-US')}</button>
     </div>
    </div>
    <div class="turntable">
     ${modelBox(v)}
     <div class="spec-title">
      <div>${tierTag(v)}<span>${v.type}</span></div>
      <h2>${v.name}</h2>
     </div>
     <svg class="leads" aria-hidden="true" preserveAspectRatio="none">
      ${['scope','silencer','laser'].map(k=>`<g data-lead="${k}" class="${loadout(v)[k]?'fitted':''}"><path vector-effect="non-scaling-stroke"/><circle r="3.4"/></g>`).join('')}
     </svg>
     ${attachment('scope','Scope',Focus,'2.5× view')}
     ${attachment('laser','Laser',ScanLine,'Start with beam active')}
     ${attachment('silencer','Silencer',Volume1,'Softer pulse and flash')}
     <button class="finish-tag" data-a="shelf:1" aria-label="Choose finish">
      <i style="background:${v.tier?'hsl('+v.h+' 85% 54%)':'#a8a8a8'}"><em style="background:${v.tier?'hsl('+v.accent+' 87% 69%)':'#525252'}"></em></i>
      <span><small>Finish</small>${v.finish||'Original'}</span>${icon(ChevronRight,15)}
     </button>
     <div class="studio-hint">${icon(Rotate3d,18)} Drag to rotate</div>
    </div>
    <div class="specs">
     <div class="specs-heading">${sign('adjust',20)} Weapon stats</div>
     <div class="measures">
      ${row(Zap,'Damage',spec.damage,spec.damage)}
      ${row(Gauge,'Fire rate',(1000/spec.interval).toFixed(1)+' /s',10000/spec.interval)}
      ${row(Timer,'Interval',spec.interval+' ms',100*spec.interval/550)}
      ${row(Layers,'Capacity',spec.capacity,100*spec.capacity/32)}
      ${row(RefreshCw,'Reload',reload.toFixed(2)+' s',reload/1.5*100)}
      ${row(ChevronsRight,'Pulse speed',Math.round(1000*speedOf(v.id))+' u/s',speedOf(v.id)*800)}
     </div>
    </div>
    <div class="rack">
     <button aria-label="Previous" data-a="cycle:-1">${icon(ChevronLeft,24)}</button>
     <div class="magazine">${rail().map(card).join('')}</div>
     <button aria-label="Next" data-a="cycle:1">${icon(ChevronRight,24)}</button>
    </div>
    <div class="spec-buttons">
      ${has(id)?`<button class="second-slot" data-a="reserve:${id}" ${equipped?'disabled':''} title="Set as the second model to switch to in a match">${icon(ArrowLeftRight,17)} ${equipped?'Backup • '+collection[state.reserve].name:id===state.reserve?'Backup equipped':'Set as backup'}</button>`:`<small>Unlock with earned coins</small>`}
      <button class="primary arm-confirm" data-a="${has(id)?'equip':'buy'}:${id}">${has(id)?equipped?icon(Check,21)+' Equipped':'Equip':`Unlock ${coin} ${v.price}`}</button>
    </div>
   </section>`
 }
 function mount(root){
   const track=root.querySelector('.magazine')
   const card=track.querySelector('[aria-pressed=true]')
   if(!card)return
   const focus=card.offsetLeft+(card.clientWidth-track.clientWidth)/2
   track.scrollLeft=focus
   track.addEventListener('wheel',e=>{
     if(Math.abs(e.deltaY)<=Math.abs(e.deltaX))return
     e.preventDefault()
     track.scrollLeft+=e.deltaY
   },{passive:false})
 }
 return {open,html,pick,g,mount,shift,show(n){skins=!!n}}
}

// Project the attachment anchor points through the same camera as the
// real model. Connectors follow the mesh during rotation or a viewport change.
export function rigLeads(element,body,cam){
 const root=element.closest('.turntable')
 if(!root)return
 const anchors=body.userData.anchors
 const entries=[...root.querySelectorAll('[data-lead]')].map(group=>{
   const key=group.dataset.lead
   return {key,path:group.querySelector('path'),dot:group.querySelector('circle'),target:anchors[key],button:root.querySelector('.pin-'+key)}
 })
 const tmp=anchors.scope.clone()
 return (dirty)=>{
   if(dirty)for(const e of entries){
    const b=e.button
    e.x=b.offsetLeft+b.offsetWidth/2
    e.y=b.offsetTop+b.offsetHeight/2
    e.w=element.clientWidth;e.h=element.clientHeight
    e.l=element.offsetLeft;e.t=element.offsetTop
   }
   for(const e of entries){
    tmp.copy(e.target).applyMatrix4(body.matrixWorld).project(cam)
    const x=Math.round((tmp.x+1)*.5*e.w+e.l),y=Math.round((1-tmp.y)*.5*e.h+e.t)
    if(x===e.lastX&&y===e.lastY)continue
    e.lastX=x;e.lastY=y
    const mid=(y+e.y)*.5
    e.path.setAttribute('d',`M${x} ${y} L${e.x} ${mid} V${e.y}`)
    e.dot.setAttribute('cx',x)
    e.dot.setAttribute('cy',y)
   }
 }
}
