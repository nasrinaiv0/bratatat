// A private invitation reserves a lobby seat only. Public matchmaking and
// starting either kind of match require independent, current venue checks.
export const cameraCapacity=6
export const cameraReady=(m,now)=>m.until>now&&m.locked&&now-m.seen<1800
export const venueError={error:'Camera play requires a current, accurate location inside the same approved venue.'}
export function cameraLobby(r,now){
 const all=r.members.length>=2&&r.members.every(m=>cameraReady(m,now))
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
  }
  m.until=proof.until
 }
 if(m.until!==undefined){
  if(body.proof&&proof?.zone!==r.zone)return venueError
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
  if(!r.members.some(a=>a.until))delete r.zone
  return
 }
 const p=r.game.players[m.id]
 Object.assign(p,{hp:0,revive:0,flight:0,input:{},left:true})
 r.game.scores[p.team]=0
 r.game.bolts=r.game.bolts.filter(b=>b.from!==m.id)
 if(r.members.length<2&&!r.game.over)r.cancel=true
}
