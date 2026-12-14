import assert from 'node:assert/strict'
import test from 'node:test'
import {handle,memoryStore} from '../../rooms.js'
import {districts,blocked,mapOf,travelTime} from '../../districts.js'
import {createGame,createPilot,step,board} from '../../rules.js'
import {marquees} from '../../src/world/marquees.js'

const roster=()=>Array.from({length:20},(_,i)=>createPilot(i,i%2))
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
function verify(g){
 const map=mapOf(g)
 assert.equal(g.players.length,20)
 assert.deepEqual([0,1].map(t=>g.players.filter(p=>p.team===t).length),[10,10])
 for(const p of g.players){
    assert.ok(!blocked(map,p.x,p.z,.75),map.id+' blocked '+p.id)
    assert.ok(g.players.every(q=>p===q||gap(p,q)>1.65),map.id+' overlap '+p.id)
    assert.ok(g.vehicles.every(v=>gap(p,v)>2.6),map.id+' parked on pilot')
 }
 assert.equal(g.vehicles.length,4)
 assert.ok(g.vehicles.every(v=>g.vehicles.every(w=>v===w||gap(v,w)>5.2)))
}
test('20 separate starts, parking spaces and respawns on all battlefields',()=>{
 for(const district of Object.keys(districts)){
   const g=createGame('squad',roster(),district)
   verify(g)
   for(const p of g.players){p.hp=0;p.revive=12}
   step(g,20)
   assert.ok(g.players.every(p=>p.hp>0))
   verify(g)
 }
})
test('large squad seats and parking re-form on intercity flight',()=>{
 const g=createGame('squad',roster(),'prism')
 assert.equal(board(g,g.players[0]),true)
 step(g,travelTime+1)
 assert.equal(g.district,'palma')
 verify(g)
})
test('private rooms retain 2v2 and constrain large lobbies to 10 per team',async()=>{
 for(const [requested,n] of [[undefined,2],[10,10],[100,2]]){
   const store=memoryStore()
   let room
   const send=(i,op,extra)=>handle(store,{room,op,key:'test-online-member-id-'+i,...extra})
   const lobby=await send(0,'create',{district:'prism',teamSize:requested})
   room=lobby.room
   assert.equal(lobby.teamSize,n)
   const ids=new Set([lobby.seat])
   const res=await Promise.all(Array.from({length:n*2-1},(_,i)=>send(i+1,'join',{teamSize:1})))
   for(const reply of res){
     assert.ok(!reply.error&&!reply.retry)
     ids.add(reply.seat)
   }
   assert.equal(ids.size,n*2)
   assert.match((await send(55,'join')).error,/full/)
   assert.equal((await send(0,'switch')).seat,0)
   assert.equal((await send(1,'start')).game,undefined)
   const snapshot=await send(0,'start')
   assert.ok(snapshot.game.players.every(p=>!p.bot&&!p.input&&!p.name.includes('undefined')))
   if(n===10)verify(snapshot.game)
   assert.equal((await send(1,'join')).seat,res[0].seat)
   assert.equal((await send(1,'leave')).left,true)
   assert.equal((await send(0,'poll')).game.players[res[0].seat].bot,true)
 }
})
test('BGC displays are mounted on tall street facades and stay out of other cities',()=>{
 for(const city of Object.values(districts)){
    const panels=marquees(city)
    assert.equal(panels.length,city.city==='bgc'?city.urban?6:3:0)
    for(const [x,y,z,yaw,w,h,id,wrap] of panels){
      assert.ok(y-h*.5>4.5&&w>=8&&id>=0&&id<=2)
      if(city.urban)continue
      assert.ok(!wrap)
      const xx=x-.48*Math.sin(yaw),zz=-z+.48*Math.cos(yaw)
      assert.ok(city.blocks.some(([height,pts])=>{
        for(let i=0;i<pts.length;i+=2){
          const j=(i+2)%pts.length
          if(height>y+h/2&&Math.hypot(xx-(pts[i]+pts[j])/2,zz-(pts[i+1]+pts[j+1])/2)<.01)return true
        }
      }))
    }
 }
})
