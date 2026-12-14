import test from 'node:test'
import assert from 'node:assert/strict'
import {handle,memoryStore} from '../../rooms.js'
import {cameraInvite,invitationCode} from '../../src/ar/invite.js'
import {zones,eligible} from '../../src/ar/zones.js'

const venues=zones([{lat:0,lon:0,radius:35},{lat:1,lon:0,radius:40}])
const fix=(lat=0)=>({fix:{lat,lon:0,accuracy:3,at:Date.now()}})
function setup(t){
 t.mock.timers.enable({apis:['Date'],now:100000})
 const store=memoryStore(venues)
 let room
 async function send(i,op,fields={}){
  const data=await handle(store,{op,mode:'camera',room,key:'camera-test-seat-00000'+i,locked:true,consent:true,...fields})
  if(!room)room=data.room
  return data
 }
 const ready=(i,lat)=>send(i,'ready',{proof:fix(lat)})
 const quick=(i,lat)=>send(i,'quick',{proof:fix(lat)})
 const advance=async(ms,ids)=>{
  while(ms>0){
   const n=Math.min(25,ms)
   t.mock.timers.tick(n);ms-=n;store.tick()
   for(const i of ids)await send(i,'poll',{proof:fix()})
  }
 }
 return {store,send,ready,quick,advance}
}
test('QR invitations accept only the matching service and camera link format',()=>{
 const host='https://game.example'
 const url=cameraInvite(host,'AB2CD')
 assert.equal(url,'https://game.example/#camera=AB2CD')
 assert.equal(invitationCode(url,host),'AB2CD')
 for(const other of ['https://other.example/#camera=AB2CD',host+'/#party=AB2CD',host+'/?test#camera=AB2CD','javascript:example#camera=AB2CD',url+'1','AB2CD',null])assert.equal(invitationCode(other,host),null)
})
test('private code grants a lobby seat only, match requires consent, live camera, same venue and host start',async t=>{
 const {store,send,ready}=setup(t)
 const a=await send(0,'create')
 assert.equal(a.mode,'camera');assert.equal(a.capacity,6)
 assert(!a.game&&!a.venueReady)
 assert((await send(1,'join',{mode:'squad'})).error)
 assert((await send(1,'join',{consent:false})).error)
 assert(!(await send(1,'join')).game)
 assert((await ready(1)).error)
 assert((await send(0,'ready',{proof:fix(),consent:false})).error)
 assert((await send(0,'ready',{proof:fix(),locked:false})).error)
 assert(!(await send(0,'start')).game)
 assert((await ready(0)).venueReady)
 assert((await ready(1,1)).error)
 assert(!(await send(0,'start')).game)
 assert((await ready(1)).roster.every(m=>m.ready))
 assert(!(await send(1,'start')).game)
 const result=await send(0,'start')
 assert.equal(result.game.players.length,2)
 assert(!result.game.players.some(p=>p.bot||!p.ring))
 assert(!/camera-test-seat|accuracy|"lat"|"lon"|"proof"/.test(JSON.stringify(result)))
 assert(!/accuracy|"lat"|"lon"|"proof"/.test(JSON.stringify(store.read(a.room))))
 assert((await send(2,'join')).error)
 assert((await send(1,'poll',{proof:fix(1)})).error)
})
test('public queue isolates private rooms, venues and tag duels, countdown requires two active players',async t=>{
 const {send,quick,advance}=setup(t)
 assert(!eligible(venues,fix(),Date.now()))
 assert((await send(0,'quick')).error)
 const a=await quick(0)
 assert(a.quick&&!a.game)
 assert((await send(9,'join',{proof:fix()})).error)
 assert.notEqual((await send(10,'create')).room,a.room)
 assert.notEqual((await quick(11,1)).room,a.room)
 assert.notEqual((await send(12,'quick',{mode:'duel'})).room,a.room)
 const b=await quick(1)
 assert.equal(b.room,a.room);assert.equal(b.autoStart,10000)
 await advance(3500,[0,1])
 await send(1,'leave')
 assert.equal((await send(0,'poll')).autoStart,null)
 await quick(2);await quick(3)
 await advance(10500,[0,2,3])
 const c=await send(3,'poll')
 assert.deepEqual(c.game.players.map(p=>p.team),[0,1,2])
 assert.equal(c.game.type,'camera')
 assert.equal(c.seat,2)
})
test('six public players start immediately, next player receives a fresh lobby',async t=>{
 const {quick}=setup(t)
 const first=await quick(0)
 for(let i=1;i<6;i++){
  const s=await quick(i)
  assert.equal(s.room,first.room)
  assert.equal(!!s.game,i===5)
 }
 assert.notEqual(first.room,(await quick(6)).room)
})
test('private host transfers, seats are compacted and leaving never spawns bots',async t=>{
 const {send,ready,advance}=setup(t)
 await send(0,'create')
 for(let i=1;i<=5;i++)await send(i,'join')
 assert((await send(6,'join')).error)
 await send(0,'leave');await send(3,'leave')
 assert((await send(1,'poll')).owner)
 for(const i of [1,2,4,5])await ready(i)
 const g=(await send(1,'start')).game
 assert.deepEqual(g.players.map(p=>p.id),[0,1,2,3])
 await send(2,'leave')
 await advance(4000,[1,4,5])
 const s=await send(5,'poll')
 assert(!s.game.suspended)
 assert(s.game.players[1].left&&!s.game.players[1].bot&&!s.game.players[1].hp)
 await send(4,'leave');await send(5,'leave')
 assert((await send(1,'poll')).error)
})
test('server resolves virtual ring contacts, ignores claimed damage, pauses on lost tracking',async t=>{
 const {store,send,ready,advance}=setup(t)
 const {room}=await send(0,'create')
 await send(1,'join')
 await ready(0);await ready(1);await send(0,'start')
 await advance(3500,[0,1])
 await send(0,'input',{seq:1,fire:true,yaw:1,pitch:.2,damage:999,score:100})
 await advance(300,[0,1])
 const before=store.read(room).game
 assert.equal(before.players[1].armor,100)
 const target=before.players[1]
 await send(0,'input',{seq:2,tap:true,yaw:Math.atan2(target.x,12),pitch:Math.atan2(target.y,Math.hypot(target.x,12)),damage:999})
 await advance(300,[0,1])
 const after=store.read(room).game
 assert.equal(after.players[1].armor,80)
 assert.equal(after.players[0].score,0)
 await send(1,'poll',{locked:false})
 t.mock.timers.tick(600);store.tick()
 assert.equal(store.read(room).game.t,after.t)
 await send(1,'poll')
 await advance(500,[0,1])
 assert(store.read(room).game.t>after.t)
})
