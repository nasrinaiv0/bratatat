import {sameArea} from './zones.js'
import {enoughSeats} from './modes.js'
import {seatAnchor} from './anchors.js'
// A private invitation reserves a lobby seat only. Public matchmaking and
// starting either kind of match require independent, current venue checks.
export const cameraReady=(m,now)=>m.until>now&&m.locked&&now-m.seen<1800
export const venueError={error:'Camera play requires a current, accurate location inside the same approved venue.'}
export function cameraLobby(r,now){
 const all=enoughSeats(r)&&r.members.every(m=>cameraReady(m,now))
 if(r.quick){
  if(!all)r.autoStart=0
  else if(!r.autoStart)r.autoStart=now+10000
 }
 return all
}
export function cameraState(r,m,now,op,proof,body){
 if(op==='ready'||r.quick&&op==='join'){
  if(!proof||body.locked!==true||body.consent!==true)return venueError
  if(r.zone===undefined){
   if(!r.quick&&r.host!==m.key)return {error:'Wait for the host to confirm their venue.'}
   r.zone=proof.zone
   if(proof.sector!==undefined)r.sector=proof.sector
  }else if(!sameArea(r,proof))return venueError
  if(r.floor&&!m.pad){
    const pad=seatAnchor(body.pad)
    if(!pad)return {error:'The shared floor needs a clear reference 2 to 9 m from each station.'}
    if(r.members.some(a=>a.pad&&Math.hypot(a.pad.x-pad.x,a.pad.z-pad.z)<1.45))
      return {error:'The floor reference overlaps another station. Check the marks before joining again.'}
    m.pad=pad
  }
  m.until=proof.until
 }
 if(m.until!==undefined){
  if(body.proof&&!sameArea(r,proof))return venueError
  if(proof)m.until=proof.until
  if(m.until<=now)return venueError
  m.locked=body.locked===true
  if(m.locked)m.unlockedAt=0
  else if(!m.unlockedAt)m.unlockedAt=now
 }
 m.seen=now
}
export function dropCameraSeat(r,m){
 r.members=r.members.filter(a=>a!==m)
 if(r.host===m.key)r.host=r.members[0]?.key
 if(!r.game){
  if(r.members.length<2)r.autoStart=0
  if(!r.members.some(a=>a.until)){delete r.zone;delete r.sector}
  return
 }
 // Everyone must see identical terminal scores even if the first client
 // has already closed its socket and sent leave.
 if(r.game.over)return
 const p=r.game.players[m.id]
 Object.assign(p,{hp:0,revive:0,flight:0,input:{},left:true})
 if(!r.game.ar?.teams&&!r.game.ar?.coop)r.game.scores[p.team]=0
 r.game.bolts=r.game.bolts.filter(b=>b.from!==m.id)
 const g=r.game,teams=new Set(r.members.map(a=>g.players[a.id].team))
 if(!g.over&&(!r.members.length||!g.ar?.coop&&teams.size<2))r.cancel=true
}
