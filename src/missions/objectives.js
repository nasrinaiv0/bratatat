// Neutral, virtual deck coordinates. No physical navigation in camera rooms.
export function setupDeck(g){
 if(!['free','capture','domination'].includes(g.type))return
 g.pickups=[{x:6,z:0,y:0,kind:'health',ready:0},{x:-6,z:0,y:0,kind:'ammo',ready:0}]
 if(g.type==='capture')g.flags=[-10,10].map((z,team)=>({team,x:0,y:0,z,home:z,owner:null}))
 if(g.type==='domination')g.hill={x:0,y:0,z:0,team:null,next:0}
}
const near=(a,b,r)=>Math.hypot(a.x-b.x,a.z-b.z)<=r
export function objectives(g,emit){
 if(!g.pickups)return
 const alive=g.players.filter(p=>p.hp&&p.vehicle<0)
 for(const box of g.pickups){
  if(box.ready>g.t)continue
  const p=alive.find(p=>near(p,box,1.4)&&(box.kind==='health'?p.hp<p.max:p.ammo<p.capacity))
  if(!p)continue
  if(box.kind==='health')p.hp=Math.min(p.max,p.hp+45)
  else {p.ammo=p.capacity;p.charge=0}
  box.ready=g.t+12000
  emit(g,'pickup',{from:p.id,kind:box.kind})
 }
 if(g.hill){
  const h=g.hill,teams=new Set(alive.filter(p=>near(p,h,3)).map(p=>p.team))
  const team=teams.size===1?[...teams][0]:null
  if(team!==h.team){h.team=team;h.next=g.t+1000}
  if(team!==null&&h.next<=g.t){g.scores[team]+=10;h.next+=1000}
 }
 for(const f of g.flags||[]){
  const owner=g.players[f.owner]
  if(owner){
   f.x=owner.x;f.z=owner.z
   if(!owner.hp){f.owner=null;continue}
   const base=g.flags[owner.team]
   if(base.owner===null&&base.z===base.home&&near(owner,base,1.8)){
    g.scores[owner.team]+=500;owner.score+=500
    f.x=0;f.z=f.home;f.owner=null
    emit(g,'capture',{from:owner.id,team:owner.team})
   }
  }else for(const p of alive){
    if(!near(p,f,1.45))continue
    if(p.team!==f.team){f.owner=p.id;break}
    if(f.z!==f.home){f.x=0;f.z=f.home;break}
  }
 }
}
