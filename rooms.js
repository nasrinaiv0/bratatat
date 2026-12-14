import {lookOf} from './pilots.js'
import {districtId,inTransit} from './districts.js'
import {createGame,createPilot,assignKit,maxGun,ability,board,step,wrap,clip,asId,deploy,reload} from './rules.js'

const KEY=/^[a-zA-Z0-9-]{20,64}$/
const CODE=/^[A-Z2-9]{5}$/
const tags='Volt Nova Echo Flare Blitz Pearl Luna Halo Ion Helix Surge Rain Azure Jet Slate Coral Pike Orbit Cove Gale'.split(' ')
const size=r=>r.quick?1:r.teamSize===10?10:2
const seats=r=>size(r)===2?[0,2,1,3]:Array.from({length:size(r)*2},(_,i)=>i)
const code=()=>Array.from(crypto.getRandomValues(new Uint8Array(5)),b=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b%32]).join('')
const num=(v,min,max)=>Number.isFinite(v)?clip(v,min,max):0
const active=(p,now)=>p&&now-p.seen<=12500
const publicSlot=m=>({id:m.id,name:m.name,gun:m.gun,drone:m.drone,rating:m.rating,team:m.id%2})
function member(body,now,id){
 const name=String(body.name||'').replace(/[^A-Za-z0-9 _-]/g,'').trim().slice(0,14)
 return {look:lookOf(body.look),key:body.key,seen:now,id,gun:asId(body.gun,maxGun),drone:asId(body.drone,4),mods:asId(body.mods,7),reserve:body.reserve,reserveMods:body.reserveMods,name:name||tags[id]+' '+(20+Math.floor(Math.random()*80)),rating:Math.round(num(body.rating,1,9999))||1000,seq:0}
}
function begin(r,now){
 const players=[]
 const n=size(r)*2
 for(let id=0;id<n;id++){
  const m=r.members.find(m=>m.id===id)
  const p=createPilot(id,id%2,m?.gun??id,m?.drone??0,m?.name??tags[id]+' CPU',!m,m?.look??{hero:id,dye:id+1,suit:id})
  assignKit(p,m?.reserve,m?.mods,m?.reserveMods)
  players.push(p)
 }
 r.game=createGame(r.quick?'duel':'squad',players,r.district)
 r.start=now+3300
}
function roomSnapshot(r,m,now,since=0){
 const snap={district:r.district,teamSize:size(r),room:r.id,seat:m.id,owner:r.host===m.key,quick:r.quick,roster:r.members.map(publicSlot),version:r.v}
 if(r.game){
   snap.countdown=Math.max(0,r.start-now)
   snap.game={...r.game,players:r.game.players.map(({input,...player})=>player),events:r.game.events.filter(e=>e.n>since)}
 }
 if(r.cancel)snap.cancel=true
 return snap
}
function advanceRoom(r,now){
 const g=r.game
 if(!g||g.over||r.cancel)return
 for(const m of r.members){
  const p=g.players[m.id]
  if(!active(m,now)){
   if(r.quick){r.cancel=true;return}
   p.bot=true;p.name=tags[m.id]+' CPU'
  }else if(now-m.seen>700){
   p.input.fire=false;p.input.side=0;p.input.fwd=0
  }
 }
 step(g,Math.max(0,Math.min(g.length,now-r.start)-g.t))
}
function operate(r,body,now){
 let me=r.members.find(m=>m.key===body.key)
 const op=body.op
 if(!r.game){
  r.members=r.members.filter(m=>active(m,now))
  if(!r.members.length)return {error:'Room expired'}
  if(!r.members.some(m=>m.key===r.host))r.host=r.members[0].key
  me=r.members.find(m=>m.key===body.key)
 }
 if(op==='join'&&!me){
   if(r.game||r.members.length>=size(r)*2)return {error:'Room is full or already playing'}
   const id=seats(r).find(id=>!r.members.some(x=>x.id===id))
   me=member(body,now,id);r.members.push(me)
   if(r.quick)begin(r,now)
 }
 if(!me)return {error:'Session expired'}
 if(op==='leave'){
   r.members=r.members.filter(m=>m!==me)
   if(r.quick&&!r.game?.over)r.cancel=true
   if(r.host===me.key)r.host=r.members[0]?.key||''
   if(r.game&&!r.quick){
    const p=r.game.players[me.id];p.bot=true;p.name=tags[p.id]+' CPU'
   }
   return {left:true}
 }
 advanceRoom(r,now)
 me.seen=now
 if(op==='switch'&&!r.game&&!r.quick){
  const id=seats(r).find(id=>id%2!==me.id%2&&!r.members.some(x=>x.id===id))
  if(id!==undefined)me.id=id
 }
 if(op==='start'&&!r.game&&!r.quick&&r.host===me.key)begin(r,now)
 if(op==='input'&&r.game&&!r.cancel&&!r.game.over&&body.seq>me.seq&&Number.isSafeInteger(body.seq)){
  const game=r.game,p=game.players[me.id]
  me.seq=body.seq
  p.name=me.name;p.bot=false
  if(p.hp>0&&now>=r.start&&!inTransit(game)){
   p.yaw=wrap(num(body.yaw,-200,200));p.pitch=num(body.pitch,-.97,.97)
   // A corner of a wide viewport at full pitch can exceed 1.25 radians.
   // Keep both offsets and the resulting elevation within the front half.
   const half=Math.PI/2
   const up=num(body.up,Math.max(-half,-half-p.pitch),Math.min(half,half-p.pitch))
   p.input={swap:!!body.swap,ride:!!body.ride,run:!!body.run,jump:!!body.jump,crouch:!!body.crouch,side:num(body.side,-1,1),fwd:num(body.fwd,-1,1),off:num(body.off,-half,half),up,fire:!!body.fire,tap:!!body.tap}
   if(body.reload)reload(game,p)
   if(body.deploy)deploy(game,p)
   if(body.skill)ability(game,p)
   if(body.flight&&r.host===me.key)board(game,p)
  }
 }
 return roomSnapshot(r,me,now,num(body.since,0,1e9))
}

export async function handle(store,body){
 if(!body||typeof body!=='object'||!KEY.test(String(body.key))||typeof body.key!=='string')return {error:'Invalid session'}
 let id=body.room
 let message=body
 const quick=body.op==='quick'
 if(quick||body.op==='create'){
   const now=Date.now(),rating=Math.round(num(body.rating,1,9999))||1000
   if(quick)id=await store.find(now,rating)
   if(!quick||!id){
    for(let tries=0;tries<4;tries++){
      const room={teamSize:!quick&&body.teamSize===10?10:2,district:districtId(body.district),id:code(),host:body.key,v:1,quick,members:[member(body,now,0)],created:now}
      if(await store.create(room))return roomSnapshot(room,room.members[0],now)
      if(quick&&!body.retry)return handle(store,{...body,retry:true})
    }
    return {error:'Cannot open a room. Try again.'}
   }
   message={...body,op:'join'}
 }
 if(!CODE.test(id))return {error:'Use the five-character room code'}
 for(let attempt=0;attempt<24;attempt++){
   const r=await store.read(id)
   if(!r||r.cancel||!r.members.length||Date.now()-r.created>1800000){
     if(quick&&!body.retry){return handle(store,{...body,op:'quick',retry:true})}
     return {error:'Room closed or unavailable'}
   }
   const prior=r.v
   r.v++
   const response=operate(r,message,Date.now())
   if(response.error){
    if(quick&&!body.retry)return handle(store,{...body,retry:true})
    return response
   }
   if(await store.write(r,prior))return response
 }
 return {retry:true}
}

export function memoryStore(){
 const rooms=new Map()
 return {
   read:id=>structuredClone(rooms.get(id)),
   create:r=>{if(rooms.has(r.id)||r.quick&&[...rooms.values()].some(q=>q.quick&&!q.game&&!q.cancel&&active(q.members[0],Date.now())))return false;rooms.set(r.id,r);return true},
   write:(r,v)=>{if(rooms.get(r.id)?.v!==v)return false;rooms.set(r.id,r);return true},
   find:(now,rating)=>[...rooms.values()].filter(r=>r.quick&&!r.game&&!r.cancel&&active(r.members[0],now)).sort((r,s)=>Math.abs(r.members[0].rating-rating)-Math.abs(s.members[0].rating-rating))[0]?.id,
   purge:()=>{for(const [id,r] of rooms)if(!r.members.length||Date.now()-r.created>1800000||r.members.every(m=>!active(m,Date.now())))rooms.delete(id)}
 }
}
