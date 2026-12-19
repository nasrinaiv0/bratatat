import test from 'node:test'
import assert from 'node:assert/strict'
import {handle,memoryStore} from '../../rooms.js'
import {createGame,createPilot,fire,deploy,step,stats,swap,reload} from '../../rules.js'
import {playlists} from '../../src/ar/modes.js'
import {floorY,floorRay,alignFloor,seatAnchor,updateOffset} from '../../src/ar/anchors.js'
import {contact} from '../../src/physics/combat.js'
import {cargo,collectSupply,supplyAt} from '../../src/ar/supplies.js'
import {zones} from '../../src/ar/zones.js'

const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,a+' != '+b)
const game=(playlist,n=playlists[playlist].min)=>createGame('camera',
 Array.from({length:n},(_,id)=>createPilot(id,id%2)), '',{playlist})
const aim=(p,o)=>{
 p.yaw=Math.atan2(o.x-p.x,o.z-p.z)
 p.pitch=Math.atan2(o.y-p.y,Math.hypot(o.x-p.x,o.z-p.z))
}
function fixture(t){
 t.mock.timers.enable({apis:['Date'],now:100000})
 const store=memoryStore(zones([{lat:0,lon:0,radius:39}]))
 const fix=()=>({fix:{lat:0,lon:0,accuracy:3,at:Date.now()}})
 let room,seq=0
 async function send(id,op,data={}){
  const result=await handle(store,{key:'private-pilot-0000000000000-'+id,op,room,mode:'camera',
    consent:true,locked:true,proof:fix(),seq:++seq,...data})
  if(!room)room=result.room
  return result
 }
 async function advance(n,ids=[0,1]){
  while(n>0){
   const dt=Math.min(150,n);n-=dt;t.mock.timers.tick(dt);store.tick()
   for(const id of ids)await send(id,'poll')
  }
 }
 return {send,advance,store}
}

test('each phone maps the same two floor marks to one room regardless of tracking origin',()=>{
 const a=alignFloor({x:2,y:-1.5,z:3},{x:3,y:-1.5,z:3})
 const b=alignFloor({x:-4,y:-1.5,z:6},{x:-4,y:-1.5,z:5})
 const left=a({x:-2,y:0,z:3,yaw:Math.PI/2,pitch:0})
 const right=b({x:-4,y:0,z:2,yaw:0,pitch:0})
 near(left.x,0);near(left.z,-4);near(left.yaw,0)
 near(right.x,0);near(right.z,4);near(Math.abs(right.yaw),Math.PI)
 assert.equal(alignFloor({x:0,y:0,z:0},{x:0,y:0,z:3}),null)
 assert.equal(alignFloor({x:0,y:0,z:0},{x:1,y:.13,z:0}),null)
 assert.equal(floorRay({yaw:0,pitch:.1},1.5),null)
 near(floorRay({yaw:0,pitch:-Math.atan(.5)},1.5).z,3)
 assert.equal(seatAnchor({x:0,y:0,z:33}),null)
 assert.deepEqual(seatAnchor({x:2.646,y:.023,z:0}),{x:2.75,y:0,z:0})
 const p={home:{x:2,y:0,z:0},x:2,y:0,z:0}
 assert.equal(updateOffset(p,{x:.63,y:0,z:0},25),false)
 assert.ok(updateOffset(p,{x:.15,y:0,z:0},50))
 assert.equal(updateOffset(p,{x:1.05,y:0,z:0},2000),false)
})

test('all camera playlists enforce their exact seat limits without bots or a city',async t=>{
 const {send,advance}=fixture(t)
 const wrong=await send(0,'create',{playlist:'constructor'})
 assert.ok(wrong.error)
 const first=await send(0,'create',{playlist:'teams',district:'palma'})
 assert.equal(first.capacity,10)
 await send(0,'ready')
 for(let i=1;i<10;i++){
   assert.ok(!(await send(0,'start')).game)
   assert.ok(!(await send(i,'join')).error)
   await send(i,'ready')
 }
 assert.ok((await send(11,'join')).error)
 const start=await send(0,'start')
 assert.equal(start.game.players.length,10)
 assert.equal(start.game.district,'')
 assert.ok(start.game.players.every((p,i)=>p.core&&!p.bot&&p.team===i%2))
 assert.deepEqual(start.game.scores,[0,0])
 await advance(3550,Array.from({length:10},(_,i)=>i))
 await send(0,'leave')
 const guest=await send(1,'poll')
 assert.equal(guest.game.players[0].left,true)
 assert.equal(guest.game.players[0].bot,false)
 assert.equal(guest.game.suspended,false)
})

test('public queues are separated by playlist and cannot request floor data',async t=>{
 const {send}=fixture(t)
 assert.ok((await send(0,'quick',{playlist:'free',floor:true})).error)
 const first=await send(0,'quick',{playlist:'duel'})
 const other=await send(1,'quick',{playlist:'pairs'})
 assert.notEqual(first.room,other.room)
 const second=await send(2,'quick',{playlist:'duel'})
 assert.equal(second.room,first.room)
 assert.equal(second.game.players.length,2)
 assert.equal(second.game.ar.playlist,'duel')
})

test('floor room requires enrollment, quantizes the shared station and drops stale inputs',async t=>{
 const {send,advance,store}=fixture(t)
 const a=await send(0,'create',{playlist:'duel',floor:true})
 await send(1,'join')
 assert.ok((await send(0,'ready')).error)
 assert.ok((await send(0,'ready',{pad:{x:0,y:0,z:.5}})).error)
 const pad={x:.011,y:.01,z:-4,lat:93,uri:'private'}
 await send(0,'ready',{pad})
 assert.ok((await send(1,'ready',{pad})).error)
 await send(1,'ready',{pad:{x:0,y:0,z:4}})
 const start=await send(0,'start')
 assert.ok(start.game.ar.floor)
 assert.deepEqual(start.game.players[0].home,{x:0,y:0,z:-4})
 assert.doesNotMatch(JSON.stringify(store.read(a.room)),/"lat"|"lon"|"uri"|accuracy/)
 assert.doesNotMatch(JSON.stringify(start),/private-pilot|proof|accuracy|\.011/)
 await advance(3450)
 await send(0,'input',{fire:true,yaw:0,pitch:0,offset:{x:20,y:0,z:0},score:9999,ammo:200,hp:600})
 await advance(300)
 assert.equal(store.read(a.room).game.players[0].ammo,24)
 await send(0,'input',{tap:true,yaw:0,pitch:0,offset:{x:0,y:0,z:0},damage:300})
 await advance(250)
 const game=store.read(a.room).game
 assert.equal(game.players[0].ammo,23)
 assert.equal(game.players[1].armor,80)
 assert.equal(game.players[0].score,0)
 await send(0,'input',{yaw:0,pitch:0,fire:true,offset:{x:0,y:0,z:0}})
 await send(1,'poll',{locked:false})
 t.mock.timers.tick(700);store.tick()
 const frozen=store.read(a.room).game
 assert.ok(frozen.suspended)
 assert.equal(frozen.t,game.t)
 await send(1,'poll')
 await advance(350)
 assert.equal(store.read(a.room).game.players[0].ammo,23)
})

test('only hostile shield cores take direct hits, automated drones cannot score on them',()=>{
 const g=game('pairs'),[a,b,c]=g.players
 aim(a,c);fire(g,a);step(g,300)
 assert.equal(c.armor,100)
 const testShot={x:a.x,z:a.z,y:a.y,type:'wing'}
 assert.equal(contact(b,testShot,b.x-a.x,0,b.z-a.z,0).f,Infinity)
 aim(a,b)
 b.shield=g.t+220;fire(g,a);step(g,250)
 assert.equal(b.armor,100)
 assert.ok(g.events.some(e=>e.type==='block'&&e.from===0))
 a.input.fire=true;step(g,1850);a.input.fire=false
 assert.equal(b.hp,0)
 assert.equal(b.armor,0)
 assert.equal(g.scores[0],100)
 step(g,2600)
 assert.equal(b.hp,100);assert.equal(b.armor,100)
 assert.ok(b.shield>g.t)
 assert.equal(b.z,b.home.z)
})

test('seven kinds of supplies stay reachable at every station with no overlapping pickup discs',()=>{
 for(const [mode,spec] of Object.entries(playlists)){
  if(mode==='classic')continue
  for(let n=spec.min;n<=spec.max;n+=spec.teams?2:1){
   const g=game(mode,n)
   for(const p of g.players){
    const found=new Set()
    for(const item of g.supplies){
      aim(p,item)
      if(supplyAt(g,p)===item)found.add(item.kind)
    }
    assert.deepEqual([...found].sort(),Object.keys(cargo).sort(),mode+' / '+n+' / '+p.id)
   }
  }
 }
})

test('ground ray, item state and collection cooldown are checked on the server',()=>{
 const g=game('duel'),[p,q]=g.players
 const events=[]
 const take=(who,item)=>collectSupply(g,who,item.id,(_,type,data)=>events.push({type,...data}))
 p.hp=15;p.armor=10;p.ready=15000;p.skillReady=18000
 for(const item of g.supplies.slice(0,7)){
  assert.equal(item.y,floorY)
  p.pitch=0
  assert.equal(take(p,item),false)
  aim(p,item)
  assert.ok(take(p,item),item.kind)
  assert.ok(item.ready>g.t)
  assert.equal(take(p,item),false)
  Object.assign(q,{x:p.x,z:p.z,yaw:p.yaw,pitch:p.pitch})
  assert.equal(take(q,item),false)
  g.t+=650
 }
 assert.equal(events.length,7)
 assert.equal(p.packs,4);assert.equal(p.hp,100);assert.equal(p.armor,100)
 assert.equal(p.droneRank,1);assert.ok(p.ready<=g.t);assert.ok(p.skillReady<=g.t)
 assert.ok(p.shield>g.t)
})

test('one magazine is spent only on a finished reload and a dry swap cannot create ammo',()=>{
 const g=game('duel'),p=g.players[0]
 p.packs=1;p.ammo=2
 reload(g,p);step(g,50);swap(g,p);step(g,450)
 assert.equal(p.packs,1)
 swap(g,p);reload(g,p);step(g,1900)
 assert.equal(p.ammo,stats(p.gun).capacity);assert.equal(p.packs,0)
 p.ammo=0;reload(g,p);step(g,3000)
 assert.equal(p.charge,0);assert.equal(p.ammo,0)
 const box=g.supplies[0];aim(p,box);p.input.collect=box.id
 step(g,25)
 assert.equal(p.ammo,stats(p.gun).capacity)
})

test('training, survival and Titan Hunt resolve distinct shared objectives and rewards',()=>{
 const training=game('range')
 step(training,90500)
 assert.equal(training.players[0].hp,100)
 assert.equal(training.players[0].reward.xp,0)
 const survival=game('survival')
 step(survival,150000)
 assert.ok(survival.over)
 assert.equal(survival.victory,false)
 const raid=game('titan'),boss=raid.drones[0]
 assert.equal(raid.titan,true)
 assert.ok(raid.players.every(p=>p.team===0&&p.core))
 step(raid,2500)
 boss.hp=19
 const p=raid.players[0]
 aim(p,boss)
 fire(raid,p);step(raid,450)
 assert.equal(raid.victory,true)
 for(const pilot of raid.players){
   assert.equal(pilot.reward.unlock,'aurora')
   assert.ok(pilot.reward.xp>=155)
 }
})

test('drone support awards drone interceptions, supports the team and returns on low power',()=>{
 const g=game('support')
 const [p,rival]=g.players
 assert.equal(p.droneRank,1)
 p.drone=3;p.hp=26;deploy(g,p);step(g,500)
 assert.equal(p.hp,44)
 assert.ok(p.wing.battery<100)
 p.wing.ammo=0;step(g,25)
 assert.equal(p.wing.returning,true)
 step(g,1000)
 assert.ok(p.flight<=g.t)
 rival.drone=2;deploy(g,rival)
 const w=rival.wing
 w.hp=1
 step(g,300);aim(p,w)
 fire(g,p);step(g,250)
 assert.equal(g.scores[0],75)
 assert.equal(rival.armor,100)
})

test('compact frames rebuild from the initial baseline after lost packets and rejoin',async t=>{
 const {compactCamera,expandCamera,cameraProtocol}=await import('../../src/ar/wire.js')
 const {send,advance}=fixture(t)
 assert.ok((await send(0,'create',{playlist:{toString:false}})).error)
 await send(0,'create',{playlist:'teams'})
 const ids=Array.from({length:10},(_,i)=>i)
 for(const i of ids){
  if(i)await send(i,'join')
  await send(i,'ready')
 }
 const start=await send(0,'start')
 await advance(3350,ids)
 const {yaw,pitch}=start.game.players[0]
 const first=await send(0,'input',{yaw,pitch,codec:cameraProtocol,deploy:true})
 const unwrap=x=>JSON.parse(JSON.stringify(x))
 assert.deepEqual(unwrap(expandCamera(first,start)).game,unwrap(await send(0,'poll')).game)
 assert.ok(JSON.stringify(first).length<JSON.stringify(start).length*.48)
 assert.throws(()=>expandCamera(first,{...start,room:'ABC'}))
 await send(0,'input',{yaw,pitch,swap:true,codec:cameraProtocol})
 await send(0,'input',{yaw,pitch,codec:cameraProtocol})
 await advance(500,ids)
 await send(0,'input',{yaw,pitch,tap:true})
 await advance(25,ids)
 await send(1,'leave')
 const current=unwrap(await send(0,'poll'))
 const frame=unwrap(compactCamera(current))
 assert.deepEqual(unwrap(expandCamera(frame,start)),current)
 assert.notEqual(current.game.players[0].gun,start.game.players[0].gun)
 assert.ok(current.game.players[0].wing)
 assert.equal(current.game.players[1].left,true)
 assert.equal(frame.game,undefined)
})

test('terminal camera standings and rewards survive the first departure',async t=>{
 const {send,store}=fixture(t)
 await send(0,'create',{playlist:'duel'})
 await send(0,'ready');await send(1,'join');await send(1,'ready')
 const start=await send(0,'start')
 const r=await store.read(start.room)
 r.game.scores[0]=100
 r.game.t=r.game.length-25
 step(r.game,25)
 assert.equal(r.game.over,true)
 await store.write(r,r.v)
 const score=await send(0,'poll')
 await send(0,'leave')
 const other=await send(1,'poll')
 assert.deepEqual(other.game.scores,[100,0])
 assert.deepEqual(other.game.players,score.game.players)
})

test('rejected tracking cannot move a core, change kit or deny later valid motion',async t=>{
 const {send,advance,store}=fixture(t)
 const {room}=await send(0,'create',{playlist:'duel',floor:true})
 await send(1,'join')
 await send(0,'ready',{pad:{x:0,y:0,z:-4}})
 await send(1,'ready',{pad:{x:0,y:0,z:4}})
 await send(0,'start')
 await advance(3500)
 const pose=(x,yaw=0)=>({yaw,pitch:0,offset:{x,y:0,z:0}})
 await send(0,'input',{...pose(0),tap:true})
 const me=()=>store.read(room).game.players[0]
 const gun=me().gun
 const malicious={deploy:true,reload:true,skill:true,swap:true,fire:true,tap:true}
 await send(0,'input',{...pose(.05,Math.PI),...malicious})
 assert.equal(me().x,0)
 assert.equal(me().yaw,0)
 assert.equal(me().input.tap,true)
 assert.equal(me().input.fire,false)
 await advance(25)
 assert.equal(me().ammo,23)
 for(let i=0;i<5;i++){
   await send(0,'input',{...pose(.6),...malicious})
   await advance(25)
   assert.equal(me().x,0)
   assert.equal(me().gun,gun)
   assert.ok(!me().flight&&!me().skillUntil&&!me().charge)
 }
 await advance(125)
 await send(0,'input',pose(.6))
 assert.equal(me().x,.6)
 await send(0,'poll',{locked:false})
 t.mock.timers.tick(1100);store.tick()
 await send(0,'poll')
 await send(1,'poll')
 await send(0,'input',pose(-.65))
 assert.equal(me().x,-.65)
 await send(0,'input',{...pose(.61),offset:{x:.63,y:0,z:.343},deploy:true})
 assert.equal(me().x,-.65)
 assert.ok(!me().flight)
})

test('the room owns hovering coordinates, command timing, recall and return state',async t=>{
 const {send,advance}=fixture(t)
 await send(0,'create',{playlist:'duel'})
 await send(0,'ready'); await send(1,'join'); await send(1,'ready')
 const first=await send(0,'start')
 await advance(3400)
 const {yaw,pitch}=first.game.players[0]
 const command=async body=>(await send(0,'input',{yaw,pitch,...body})).game.players[0]
 assert.equal((await command({command:'hold'})).wing,undefined)
 const deployed=await command({deploy:true})
 assert.ok(deployed.wing.hp===150)
 await advance(620)
 const {wing}=await command({command:'hold',x:990,y:999,z:991,hold:{x:991}})
 const fixed={x:wing.x,y:wing.y,z:wing.z}
 assert.ok(Math.abs(fixed.x)<20&&Math.abs(fixed.z)<20)
 assert.deepEqual(wing.hold,fixed)
 assert.deepEqual((await command({command:'follow'})).wing.hold,fixed)
 await advance(500)
 assert.deepEqual((await command({command:'path',hold:{x:1}})).wing.hold,fixed)
 const held=await command({yaw:yaw+.19,pitch:-.26})
 for(const k of ['x','y','z'])near(held.wing[k],fixed[k])
 assert.equal((await command({command:'follow'})).wing.hold,undefined)
 await advance(420)
 const peer=(await send(1,'poll')).game.players[0].wing
 assert.equal(peer.hold,undefined)
 await command({deploy:true})
 await advance(130)
 const w=(await command({command:'hold'})).wing
 assert.ok(w.returning&&w.returnAt>0&&!w.hold)
 const ammo=w.ammo
 await advance(780)
 const after=await send(1,'poll')
 assert.ok(after.game.players[0].flight<=after.game.t)
 assert.equal(after.game.players[0].wing.ammo,ammo)
})

test('Medic and Support conserve charges and avoid invalid assists',()=>{
 for(const grade of [3,4]){
   const g=game('range',2),[p,other]=g.players
   p.drone=grade
   assert.ok(deploy(g,p))
   const start=p.wing.ammo
   step(g,920)
   assert.equal(p.wing.ammo,start)
   other.hp=45;other.ammo=3;other.left=true
   step(g,180)
   assert.equal(p.wing.ammo,start)
   other.left=false
   step(g,180)
   assert.equal(p.wing.ammo,start-1)
   assert.deepEqual(g.events.find(e=>e.type==='assist').helped,[other.id])
   assert.equal(other.hp,grade===3?63:45)
   assert.equal(other.ammo,grade===4?8:3)
 }
})
