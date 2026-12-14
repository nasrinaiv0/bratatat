import test from 'node:test'
import assert from 'node:assert/strict'
import {access} from '../../src/ar/access.js'
import {zones,eligible} from '../../src/ar/zones.js'
import {markerPose} from '../../src/ar/marker.js'
import {handle,memoryStore} from '../../rooms.js'
import {createGame,createPilot,step,deploy,stats} from '../../rules.js'
import {contact} from '../../src/physics/combat.js'
import {graphics} from '../../graphics.js'
import {gameRequest} from '../../online-api.js'

const zone={lat:0,lon:0,radius:42,tags:['BR1-testVenue0000001','BR1-testVenue0000002']}
const list=zones([zone,{...zone,tags:['BR1-testVenue0000003','BR1-testVenue0000004']}])
const proof=(at,extra={})=>({marker:zone.tags[0],fix:{lat:0,lon:0,accuracy:2,at,...extra}})
const key=n=>'test-identity-0000000000'+n
const pair=(type,role=0)=>createGame(type,[createPilot(0,0,0,role),createPilot(1,1)])
test('HTTP input limit uses bytes, including streamed requests without a length header',async()=>{
 const post=async body=>{
   const bytes=new TextEncoder().encode(JSON.stringify({key:key(0),op:'create',name:body}))
   const stream=new ReadableStream({start(c){c.enqueue(bytes.slice(0,101));c.enqueue(bytes.slice(101));c.close()}})
   const req=new Request('https://test.invalid/api/arena',{method:'POST',headers:{'Content-Type':'application/json'},body:stream,duplex:'half'})
   return gameRequest(memoryStore(),req)
 }
 assert.equal((await post('é'.repeat(1024))).status,413)
 assert((await (await post('Player')).json()).room)
})
test('signed anonymous seats, expiration and per-window limits',()=>{
 const s=access(true),id=s.issue()
 assert(s.verify(id))
 assert(!s.verify({...id,key:'0'.repeat(32)}))
 assert(!s.verify({...id,expires:Date.now()-5}))
 assert(!s.verify({}))
 assert(s.allow('a',1,0));assert(!s.allow('a',1,1));assert(s.allow('a',1,1000))
})
test('fail closed on inaccurate, expired, mocked, out-of-zone and high speed fixes',()=>{
 const now=Date.now()
 assert.deepEqual(eligible(list,proof(now),now),{zone:0,seenTag:0,until:now+15000})
 for(const extra of [{speed:5},{mocked:true},{at:now-16000},{at:now+9000},{lat:.001},{lon:190},{accuracy:-1},{accuracy:32},{accuracy:null},{lat:.0003,accuracy:12}]){
  assert.equal(eligible(list,proof(now,extra),now),null)
 }
 assert.equal(eligible([],proof(now),now),null)
 assert.throws(()=>zones([{...zone,radius:Infinity}]))
})
test('player tag resolves screen center in marker coordinates, rejects skew',()=>{
 const corners={topLeftCorner:{x:220,y:110},topRightCorner:{x:320,y:110},bottomLeftCorner:{x:220,y:210},bottomRightCorner:{x:320,y:210}}
 const p=markerPose(corners,640,320)
 assert.equal(p.x,2);assert.equal(p.y,0);assert.equal(p.ray.x,2)
 assert(markerPose(corners,644,320).ray.x>2)
 const tilted={topLeftCorner:{x:230,y:110},topRightCorner:{x:330,y:120},bottomRightCorner:{x:320,y:220},bottomLeftCorner:{x:220,y:210}}
 const near=markerPose(tilted,658,336)
 assert(near.x<2.2&&near.ray.x>2)
 corners.topLeftCorner.x+=70
 assert.equal(markerPose(corners,640,320),null)
})
test('two real seats, no bot bypass, server clock freezes, no fix or ticket in snapshots',async t=>{
 t.mock.timers.enable({apis:['Date'],now:100000})
 const store=memoryStore(list)
 let room
 const send=(i,op,body={})=>handle(store,{key:key(i),room,op,locked:true,mode:'party',...body})
 const consent={proof:proof(Date.now()),consent:true}
 assert((await send(0,'create')).error)
 const a=await send(0,'create',consent);room=a.room
 assert(!(await send(0,'start')).game)
 assert((await send(1,'join',{proof:consent.proof})).error)
 assert((await send(1,'join',{...consent,proof:{...consent.proof,marker:list[1].tags[0]}})).error)
 assert((await send(1,'join',consent)).error)
 const b=await send(1,'join',{...consent,proof:{...consent.proof,marker:zone.tags[1]}})
 assert.equal(b.seat,1);assert(!b.game.players.some(p=>p.bot))
 assert(!JSON.stringify(b).includes('identity'))
 assert(!/testVenue|accuracy|"lat"|"lon"/.test(JSON.stringify(store.read(room))))
 for(let i=0;i<7;i++){
   t.mock.timers.tick(500)
   await send(0,'poll');await send(1,'poll')
 }
 await send(0,'input',{seq:1,rayX:0,rayY:0,fire:true,damage:999,hp:500,ammo:999,score:999,side:1})
 t.mock.timers.tick(240);store.tick()
 const g=store.read(room).game
 assert.equal(g.players[0].hp,100);assert.equal(g.players[0].x,0)
 assert.equal(g.players[0].ammo,22);assert.equal(g.players[1].armor,80)
 assert.equal(g.players[0].score,0)
 await send(1,'poll',{locked:false})
 t.mock.timers.tick(700);store.tick()
 assert.equal(store.read(room).game.t,g.t)
 assert.equal(store.read(room).game.players[0].input.fire,false)
 await send(1,'poll');await send(0,'poll')
 t.mock.timers.tick(100);store.tick()
 assert(store.read(room).game.t>g.t)
 await send(0,'leave')
 assert((await send(1,'poll')).error)
})
test('nearby queue is isolated from ranked duels and other markers',async()=>{
 const store=memoryStore(list)
 const queue=(i,venue)=>handle(store,{key:key(i),op:'quick',mode:venue?'party':'duel',consent:true,locked:true,proof:venue&&{...proof(Date.now()),marker:venue.tags[i===3?1:0]}})
 const a=await queue(0,zone),b=await queue(1),c=await queue(2,list[1])
 assert.equal(new Set([a.room,b.room,c.room]).size,3)
 const rival=await queue(3,zone)
 assert.equal(a.room,rival.room);assert.equal(rival.game.type,'party')
})
test('5v5, co-op raid, objective and free rooms start in the selected ruleset',async()=>{
 for(const mode of ['squad','raid','free','capture','domination']){
  const store=memoryStore()
  const {room}=await handle(store,{key:key(1),op:'create',teamSize:5,mode})
  await handle(store,{key:key(2),op:'join',room})
  const {game}=await handle(store,{key:key(1),op:'start',room})
  assert.equal(game.type,mode)
  if(mode==='squad')assert.equal(game.players.length,10)
  if(mode==='raid'){assert(game.players.every(p=>p.team===0));assert.equal(game.drones[0].kind,'titan')}
  if(mode==='free')assert.equal(new Set(game.players.map(p=>p.team)).size,4)
 }
})
test('swept contact chooses the first region and resolves shields first',()=>{
 const p={x:0,y:0,z:10,vehicle:-1,shield:0}
 const hit=y=>contact(p,{x:0,y,z:0,radius:.04},0,0,20,10).part
 assert.equal(hit(.62),'head');assert.equal(hit(.1),'torso');assert.equal(hit(-.7),'limb')
 assert.equal(hit(2),undefined);p.armor=100;assert.equal(hit(0),'armor')
 p.shield=200;assert.equal(hit(0),'shield')
})
test('control, capture and consumable cooldowns',()=>{
 const g=pair('capture'),p=g.players[0]
 p.x=0;p.z=10;step(g,25);assert.equal(g.flags[1].owner,0)
 p.z=-10;step(g,25);assert.equal(g.scores[0],500)
 p.x=6;p.z=0;p.hp=1;step(g,75);assert.equal(p.hp,46)
 p.x=-6;p.ammo=1;step(g,25);assert.equal(p.ammo,stats(p.gun).capacity)
 const h=pair('domination')
 h.players[0].x=h.players[0].z=0
 step(h,1050);assert.equal(h.scores[0],10)
 h.players[1].x=h.players[1].z=0;step(h,1050);assert.equal(h.scores[0],10)
})
test('six escorts deploy, perform their role, exhaust battery and cool down',()=>{
 for(let role=0;role<6;role++){
  const g=pair('duel',role),p=g.players[0]
  p.hp=40;p.ammo=1
  assert(deploy(g,p));assert.equal(p.wing.hp,150)
  step(g,500)
  if(role===1)assert.equal(g.scan[0],9000)
  if(role===2)assert(p.shield>g.t)
  if(role===3)assert(p.hp>40)
  if(role===4)assert(p.ammo>1)
  if([0,5].includes(role))assert(g.bolts.length)
  step(g,9100);assert(p.wing.battery<=15);assert(!deploy(g,p))
 }
})
test('adaptive budget, legacy aliases and manual controls',()=>{
 const q=graphics({graphics:'Ultra Low',fps:120,resolution:.8,aa:false,particles:false},{},{})
 assert.equal(q.limit,30);assert.equal(q.current.particles,0)
 assert(q.ratio(800,400,2)<.8)
})

test('camera collisions are restricted to the tag square, even with large pulse effects',()=>{
 const marker={x:0,y:0,z:12,tag:true}
 const shot={type:'pulse',x:0,y:0,z:10,radius:.49}
 for(const [x,y] of [[2.01,0],[-2.2,1],[0,-2.01],[1,2.5]]){
  assert.equal(contact(marker,{...shot,x,y},0,0,3,0).f,Infinity)
 }
 assert.equal(contact(marker,shot,0,0,3,0).part,'tag')
 assert.equal(contact(marker,{...shot,type:'wing'},0,0,3,0).f,Infinity)
 const g=pair('party')
 deploy(g,g.players[0])
 step(g,3400)
 assert.equal(g.players[1].armor,100)
 assert(!g.events.some(e=>e.type==='zap'))
})
test('depletion, automatic reload, immunity and respawn use the simulation clock',()=>{
 const g=pair('party'),[p,rival]=g.players
 const shoot=()=>{p.input={rayX:0,rayY:0,fire:true,off:0,up:0}}
 p.ammo=1
 shoot();step(g,240)
 assert.equal(p.ammo,0);assert(p.charge>g.t);assert.equal(rival.armor,80)
 p.input.fire=false
 step(g,1200)
 assert.equal(p.ammo,stats(p.gun).capacity)
 shoot();step(g,1650)
 assert.equal(rival.hp,0);assert.equal(p.kills,1)
 p.input.fire=false
 step(g,2300)
 assert.equal(rival.hp,100);assert.equal(rival.armor,100)
 shoot();step(g,300)
 assert.equal(rival.armor,100);assert(g.events.some(e=>e.type==='block'))
})
test('a cooperative raid can reach server victory and synchronize both teammates',()=>{
 const g=pair('raid')
 assert.equal(g.drones[0].kind,'titan')
 step(g,2500)
 for(let i=0;i<3600&&!g.over;i++){
  for(const p of g.players){
   const boss=g.drones[0]
   const dx=boss.x-p.x,dz=boss.z-p.z
   p.yaw=Math.atan2(dx,dz)
   p.pitch=Math.atan2(boss.y-p.y,Math.hypot(dx,dz))
   p.input.fire=true
  }
  step(g,50)
 }
 assert(g.over&&g.victory)
 assert(g.players.every(p=>p.team===0&&p.hits>0))
})
