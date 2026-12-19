import {compactCamera,cameraProtocol} from './src/ar/wire.js'
import {cameraMode,playlists,seatLimit,seatTeam} from './src/ar/modes.js'
import {acceptCameraPose} from './src/ar/anchors.js'
import {cameraReady,cameraLobby,cameraState,dropCameraSeat,venueError} from './src/ar/lobby.js'
import {eligible,sameArea} from './src/ar/zones.js'
import {lookOf} from './pilots.js'
import {districtId,inTransit} from './districts.js'
import {createGame,createPilot,assignKit,maxGun,ability,board,step,wrap,clip,asId,deploy,reload,directWing} from './rules.js'

const KEY=/^[a-zA-Z0-9-]{20,64}$/
const CODE=/^[A-Z2-9]{5}$/
const tags='Volt Nova Echo Flare Blitz Pearl Luna Halo Ion Helix Surge Rain Azure Jet Slate Coral Pike Orbit Cove Gale'.split(' ')
const size=r=>r.quick||r.mode==='party'?1:[5,10].includes(r.teamSize)?r.teamSize:2
const tracked=(m,t)=>m.until>t&&m.locked&&t-m.seen<1100
const partyError={error:'Camera Party needs consent, a current location and the other player’s matching tag.'}
const seats=r=>r.mode==='camera'?Array.from({length:seatLimit(r)},(_,i)=>i):size(r)===2?[0,2,1,3]:Array.from({length:size(r)*2},(_,i)=>i)
const code=()=>Array.from(crypto.getRandomValues(new Uint8Array(5)),b=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b%32]).join('')
const num=(v,min,max)=>Number.isFinite(v)?clip(v,min,max):0
const active=(p,now)=>p&&now-p.seen<=12500
const expiredCamera=(m,now)=>!active(m,now)||m.until<=now||m.unlockedAt&&now-m.unlockedAt>12500
const publicSlot=m=>({id:m.id,name:m.name,gun:m.gun,drone:m.drone,rating:m.rating,team:m.id%2})
function member(body,now,id){
 const name=(typeof body.name==='string'?body.name:'').replace(/[^A-Za-z0-9 _-]/g,'').trim().slice(0,14)
 return {look:lookOf(body.look),key:body.key,seen:now,id,gun:asId(body.gun,maxGun),drone:asId(body.drone,5),mods:asId(body.mods,7),reserve:Number.isInteger(body.reserve)?asId(body.reserve,maxGun):undefined,reserveMods:asId(body.reserveMods,7),name:name||tags[id]+' '+(20+Math.floor(Math.random()*80)),rating:Math.round(num(body.rating,1,9999))||1000,seq:0}
}
function begin(r,now){
 const players=[]
 const camera=r.mode==='camera'
 if(camera)r.members.forEach((m,i)=>m.id=i)
 const n=camera?r.members.length:size(r)*2
 for(let id=0;id<n;id++){
  const m=r.members.find(m=>m.id===id)
  const p=createPilot(id,id%2,m?.gun??id,m?.drone??0,m?.name??tags[id]+' CPU',!m,m?.look??{hero:id,dye:id+1,suit:id})
  assignKit(p,m?.reserve,m?.mods,m?.reserveMods)
  players.push(p)
 }
 r.game=createGame(r.mode||'squad',players,r.district,camera?
   {playlist:r.playlist,anchors:r.floor?r.members.map(m=>m.pad):null}:{})
 r.last=now
 r.start=now+3300
}
function roomSnapshot(r,m,now,since=0){
 const snap={mode:r.mode,district:r.district,teamSize:size(r),room:r.id,seat:m.id,owner:r.host===m.key,quick:r.quick,roster:r.members.map(publicSlot),version:r.v}
 if(r.mode==='camera'){
   snap.playlist=r.playlist
   snap.floor=!!r.floor
   snap.capacity=seatLimit(r)
   snap.venueReady=r.zone!==undefined
   snap.roster=r.members.map((a,i)=>({...publicSlot(a),team:r.game?r.game.players[a.id].team:seatTeam(cameraMode(r),i),ready:cameraReady(a,now)}))
   snap.autoStart=r.autoStart?Math.max(0,r.autoStart-now):null
 }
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
 if(r.mode==='camera'||r.mode==='party'){
   // Freeze the clock and in-flight pulses for every seat on a short dropout.
   if(r.mode==='camera'){
    for(const m of [...r.members])if(expiredCamera(m,now))dropCameraSeat(r,m)
    if(r.cancel)return
    g.suspended=r.members.some(m=>!cameraReady(m,now))
   }else g.suspended=r.members.length!==2||r.members.some(m=>!tracked(m,now))
   if(g.suspended){
    for(const p of g.players){
     p.input.fire=p.input.tap=p.input.guard=p.input.swap=false
     delete p.input.collect
    }
    r.start+=Math.max(0,now-r.last)
   }
   r.last=now
 }
 for(const m of r.members){
  const p=g.players[m.id]
  if(!active(m,now)){
   if(r.quick||r.mode==='party'){r.cancel=true;return}
   p.bot=true;p.name=tags[m.id]+' CPU'
  }else if(now-m.seen>700||['party','camera'].includes(g.type)&&(!m.lastInput||now-m.lastInput>250)){
   p.input.fire=p.input.tap=p.input.guard=false;p.input.side=0;p.input.fwd=0;delete p.input.collect
  }
 }
 if(g.suspended)return
 const elapsed=Math.max(0,Math.min(g.length,now-r.start)-g.t)
 step(g,Math.floor(elapsed/25)*25)
}
function operate(r,body,now,proof,matched){
 const camera=r.mode==='camera'
 if(camera!==(body.mode==='camera')&&body.op!=='leave')return {error:'Use a Camera Party room invitation.'}
 if(camera&&body.op==='join'&&(body.consent!==true||matched!==r.quick))return {error:'Use a private Camera Party invitation or join the public queue.'}
 const party=r.mode==='party'
 if(body.mode==='party'&&!party)return {error:'Use a Camera Party code.'}
 let me=r.members.find(m=>m.key===body.key)
 const op=body.op
 if(!r.game){
  if(camera){
   for(const m of [...r.members]){
    if(expiredCamera(m,now))dropCameraSeat(r,m)
   }
  }else r.members=r.members.filter(m=>active(m,now))
  if(!r.members.length)return {error:'Room expired'}
  if(!r.members.some(m=>m.key===r.host))r.host=r.members[0].key
  me=r.members.find(m=>m.key===body.key)
 }
 if(op==='join'&&!me){
   if(r.game||r.members.length>=(camera?seatLimit(r):size(r)*2))return {error:'Room is full or already playing'}
   if(party&&(!sameArea(r,proof)||r.members.some(m=>m.seenTag===proof?.seenTag)||body.consent!==true||body.locked!==true))return partyError
   const id=seats(r).find(id=>!r.members.some(x=>x.id===id))
   me=member(body,now,id);r.members.push(me)
   if(party)me.seenTag=proof.seenTag
   if(!camera&&(r.quick||party))begin(r,now)
 }
 if(!me)return {error:'Session expired'}
 if(camera){
   if(op==='leave'){dropCameraSeat(r,me);return {left:true}}
   if(expiredCamera(me,now))return {error:'Camera session expired.'}
   const issue=cameraState(r,me,now,op,proof,body)
   if(issue)return issue
   if(!r.game&&cameraLobby(r,now)){
    if(r.quick?now>=r.autoStart||r.members.length===seatLimit(r):op==='start'&&r.host===me.key)begin(r,now)
   }
 }
 if(op==='leave'){
   r.members=r.members.filter(m=>m!==me)
   if((r.quick||party)&&!r.game?.over)r.cancel=true
   if(r.host===me.key)r.host=r.members[0]?.key||''
   if(r.game&&!r.quick&&!party){
    const p=r.game.players[me.id];p.bot=true;p.name=tags[p.id]+' CPU'
   }
   return {left:true}
 }
 if(party){
   if(body.proof&&(!sameArea(r,proof)||proof?.seenTag!==me.seenTag))return partyError
   if(proof)me.until=proof.until
   if(!(me.until>now))return partyError
   me.locked=body.locked===true
 }
 advanceRoom(r,now)
 me.seen=now
 if(op==='switch'&&!camera&&!r.game&&!r.quick&&!['raid','free','party'].includes(r.mode)){
  const id=seats(r).find(id=>id%2!==me.id%2&&!r.members.some(x=>x.id===id))
  if(id!==undefined)me.id=id
 }
 if(op==='start'&&!camera&&!party&&!r.game&&!r.quick&&r.host===me.key)begin(r,now)
 if(op==='input'&&r.game&&!r.cancel&&!r.game.over&&body.seq>me.seq&&Number.isSafeInteger(body.seq)){
  const game=r.game,p=game.players[me.id]
  // Only the last snapshot actually sent to this member is eligible for
  // bounded projectile catch-up. No change to cooldown, ammo or tick time.
  const elapsed=game.t-me.stamp
  const catchup=body.stamp===me.stamp&&elapsed>=0&&elapsed<300?Math.min(75,Math.floor(elapsed/2)):0
  const previous=p.input
  me.seq=body.seq
  p.name=me.name;p.bot=false
  const playing=p.hp>0&&now>=r.start&&!game.suspended&&!inTransit(game)
  if(playing&&camera&&!acceptCameraPose(game.ar,p,me,body,now,r.start)){
    // Stop sustained actions, without discarding an already validated tap.
    p.input.fire=p.input.guard=false
  }else if(playing){
   me.lastInput=now
   p.yaw=wrap(num(body.yaw,-200,200));p.pitch=num(body.pitch,-.97,.97)
   // A corner of a wide viewport at full pitch can exceed 1.25 radians.
   // Keep both offsets and the resulting elevation within the front half.
   const half=Math.PI/2
   const up=num(body.up,Math.max(-half,-half-p.pitch),Math.min(half,half-p.pitch))
   p.input={swap:!!body.swap,ride:!!body.ride,run:!!body.run,jump:!!body.jump,crouch:!!body.crouch,side:num(body.side,-1,1),fwd:num(body.fwd,-1,1),off:num(body.off,-half,half),up,fire:!!body.fire,tap:!!body.tap}
   if(camera){
    p.input={side:0,fwd:0,up:0,off:0,fire:body.fire===true,tap:body.tap===true,swap:body.swap===true}
    if(game.ar){
     p.pitch=num(body.pitch,-1.51,1.51)
     p.input.guard=game.titan&&body.guard===true
     if(Number.isInteger(previous.collect))p.input.collect=previous.collect
     else if(Number.isInteger(body.collect))p.input.collect=body.collect
     p.input.swap||=previous.swap===true
    }
   }
   if(party){
    p.yaw=Math.PI;p.pitch=0
    const valid=Number.isFinite(body.rayX)&&Math.abs(body.rayX)<=9&&Number.isFinite(body.rayY)&&Math.abs(body.rayY)<=6
    p.input={rayX:valid?body.rayX:0,rayY:valid?body.rayY:0,side:0,fwd:0,up:0,off:0,fire:valid&&!!body.fire,tap:valid&&!!body.tap}
   }
   // Preserve a tap across two input packets in one tick, including the
   // original virtual marker coordinates. A later packet cannot redirect it.
   if(previous.tap){
    p.input.tap=true
    if(camera){p.yaw=previous.yaw;p.pitch=previous.pitch}
    if(party){p.input.rayX=previous.rayX;p.input.rayY=previous.rayY}
   }
   if(camera&&p.input.tap){p.input.yaw=p.yaw;p.input.pitch=p.pitch}
   p.input.catchup=catchup
   if(body.reload)reload(game,p)
   if(body.deploy===true){
    if(p.flight>game.t)directWing(game,p,'return')
    else deploy(game,p)
   }else if(game.ar&&typeof body.command==='string')directWing(game,p,body.command)
   if(body.skill)ability(game,p)
   if(body.flight&&r.host===me.key)board(game,p)
  }
 }
 if(r.game)me.stamp=r.game.t
 const reply=roomSnapshot(r,me,now,num(body.since,0,1e9))
 return body.codec===cameraProtocol&&op==='input'&&reply.game?.ar&&!reply.game.over?
   compactCamera(reply):reply
}

export async function handle(store,body){
 if(!body||typeof body!=='object'||typeof body.key!=='string'||!KEY.test(body.key))return {error:'Invalid session'}
 const camera=body.mode==='camera'
 const playlist=camera?(body.playlist??'classic'):''
 if(camera&&(typeof playlist!=='string'||!Object.hasOwn(playlists,playlist)))return {error:'Unknown Camera Party mode.'}
 if(camera&&body.floor===true&&(body.op==='quick'||playlist==='classic'))return {error:'Floor alignment is for private arena rooms.'}
 if(camera&&!store.findCamera)return {error:'Camera rooms need the Node game service.'}
 const proof=eligible(store.zones,body.proof,Date.now(),camera)
 let id=body.room
 let message=body
 const quick=body.op==='quick'
 if(quick||body.op==='create'){
   const now=Date.now(),rating=Math.round(num(body.rating,1,9999))||1000
   const party=body.mode==='party'
   if(party&&(!proof||body.consent!==true||body.locked!==true))return partyError
   if(camera&&(body.consent!==true||quick&&(!proof||body.locked!==true)))return venueError
   const mode=camera?'camera':party?'party':quick?'duel':['raid','free','capture','domination'].includes(body.mode)?body.mode:'squad'
   const zone=party||camera&&quick?proof.zone:undefined
   if(quick)id=camera?store.findCamera(now,zone,playlist,proof):await store.find(now,rating,zone,proof?.seenTag,proof)
   if(party&&quick&&!id&&store.waitingForOtherTag?.(zone,proof.seenTag,now))return partyError
   if(!quick||!id){
    for(let tries=0;tries<4;tries++){
      const teamSize=mode==='squad'&&[5,10].includes(body.teamSize)?body.teamSize:2
      const district=['duel','squad','raid'].includes(mode)?districtId(body.district):''
      const host=member(body,now,0)
      if(camera&&quick)Object.assign(host,{until:proof.until,locked:true})
      if(party)Object.assign(host,{until:proof.until,seenTag:proof.seenTag,locked:true})
      const room={teamSize,district,mode,zone,id:code(),host:body.key,v:1,quick,members:[host],created:now}
      if(zone!==undefined&&proof.sector!==undefined)room.sector=proof.sector
      if(camera)Object.assign(room,{playlist,floor:body.floor===true})
      if(await store.create(room))return roomSnapshot(room,room.members[0],now)
      if(quick&&!body.retry)return handle(store,{...body,retry:true})
    }
    return {error:'Cannot open a room. Try again.'}
   }
   message={...body,op:'join'}
 }
 if(typeof id!=='string'||!CODE.test(id))return {error:'Use the five-character room code'}
 for(let attempt=0;attempt<24;attempt++){
   const r=await store.read(id)
   if(!r||r.cancel||!r.members.length||Date.now()-r.created>1800000){
     if(quick&&!body.retry){return handle(store,{...body,op:'quick',retry:true})}
     return {error:'Room closed or unavailable'}
   }
   const prior=r.v
   r.v++
   // An explicit failed venue recheck must invalidate the previous proof
   // immediately. Returning an error alone would leave the live room playing.
   if((r.mode==='camera'||r.mode==='party')&&message.op!=='leave'){
    const m=r.members.find(a=>a.key===message.key)
    if(m?.until!==undefined){
     const invalid=Object.hasOwn(message,'proof')&&(!sameArea(r,proof)||
        r.mode==='party'&&proof.seenTag!==m.seenTag)
     if(invalid||m.recheck&&!proof){
       const now=Date.now()
       m.recheck=true;m.locked=false;m.unlockedAt||=now
       advanceRoom(r,now)
       if(!await store.write(r,prior))continue
       return r.mode==='camera'?venueError:partyError
     }
     if(proof)delete m.recheck
    }
   }
   const response=operate(r,message,Date.now(),proof,quick)
   if(response.error){
    if(quick&&!body.retry)return handle(store,{...body,retry:true})
    return response
   }
   if(await store.write(r,prior))return response
 }
 return {retry:true}
}

export function memoryStore(zones=[]){
 const rooms=new Map()
 return {
   zones,
   voiceSeat(id,key){
    const r=rooms.get(id),m=r?.members.find(m=>m.key===key)
    if(!active(m,Date.now())||!r.game||r.game.over||r.cancel||['duel','free','party'].includes(r.mode))return
    if(r.mode==='camera'&&(!(r.game.ar?.coop||r.game.ar?.teams)||r.game.suspended||!cameraReady(m,Date.now())))return
    return {id:m.id,team:r.game.players[m.id].team}
   },
   blocked(id,a,b){
    const r=rooms.get(id)
    return r?.blocks?.includes(a+'-'+b)||r?.blocks?.includes(b+'-'+a)
   },
   block(id,a,b,report){
    const r=rooms.get(id)
    if(!r?.game||!r.members.some(m=>m.id===b)||r.game.players[a].team!==r.game.players[b].team)return false
    const k=a+'-'+b
    r.blocks??=[];r.reports??=[]
    if(!r.blocks.includes(k))r.blocks.push(k)
    if(report){
      if(r.reports.includes(k))return false
      r.reports.push(k)
    }
    r.v++
    return true
   },
   tick(now=Date.now()){
    for(const r of rooms.values()){
     if(!r.game||r.cancel||r.game.over)continue
     advanceRoom(r,now)
     r.v++
    }
   },
   read:id=>structuredClone(rooms.get(id)),
   findCamera:(now,zone,playlist='classic',proof)=>[...rooms.values()].find(r=>r.quick&&r.mode==='camera'&&r.playlist===playlist&&r.zone===zone&&sameArea(r,proof)&&!r.game&&!r.cancel&&r.members.length<seatLimit(r)&&r.members.some(m=>!expiredCamera(m,now)))?.id,
   create:r=>{if(rooms.size>=512||rooms.has(r.id)||r.quick&&r.mode!=='camera'&&[...rooms.values()].some(q=>q.quick&&q.mode!=='camera'&&q.zone===r.zone&&!q.game&&!q.cancel&&active(q.members[0],Date.now())))return false;rooms.set(r.id,r);return true},
   write:(r,v)=>{if(rooms.get(r.id)?.v!==v)return false;rooms.set(r.id,r);return true},
   waitingForOtherTag:(zone,tag,now)=>[...rooms.values()].some(r=>r.quick&&r.mode!=='camera'&&r.zone===zone&&!r.game&&!r.cancel&&r.members[0]?.seenTag===tag&&active(r.members[0],now)),
   find:(now,rating,zone,seenTag,proof)=>[...rooms.values()].filter(r=>r.quick&&r.mode!=='camera'&&r.zone===zone&&(zone===undefined||sameArea(r,proof)&&r.members[0]?.seenTag!==seenTag)&&!r.game&&!r.cancel&&active(r.members[0],now)).sort((r,s)=>Math.abs(r.members[0].rating-rating)-Math.abs(s.members[0].rating-rating))[0]?.id,
   purge:()=>{for(const [id,r] of rooms)if(!r.members.length||Date.now()-r.created>1800000||r.members.every(m=>!active(m,Date.now())))rooms.delete(id)}
 }
}
