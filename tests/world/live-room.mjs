// Exercise 20 independent WebSocket clients against the built game server.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {setTimeout as wait} from 'node:timers/promises'
import {WebSocket} from 'ws'
const server=process.env.ARENA_URL||'ws://127.0.0.1:3000/arena'
const clients=Array.from({length:21},()=>({}))
let room
async function connect(c){
 if(!c.auth){
  const url=new URL(server)
  url.protocol=url.protocol==='wss:'?'https:':'http:'
  url.pathname='/api/transport'
  const {key,signature,expires}=await (await fetch(url)).json()
  c.auth={key,signature,expires}
 }
 const ws=c.ws=new WebSocket(server)
 await once(ws,'open')
}
async function send(c,op,fields={}){
 const result=once(c.ws,'message',{signal:AbortSignal.timeout(12000)})
 c.ws.send(JSON.stringify({op,room,...c.auth,...fields}))
 const [bytes]=await result
 const reply=JSON.parse(bytes)
 assert.ok(!reply.retry)
 return reply
}
try{
 await Promise.all(clients.map(connect))
 const first=await send(clients[0],'create',{district:'prism',teamSize:10})
 room=first.room
 assert.equal(first.teamSize,10)
 const peers=clients.slice(0,20)
 const sessions=[first,...await Promise.all(peers.slice(1).map(c=>send(c,'join')))]
 assert.equal(new Set(sessions.map(r=>r.seat)).size,20)
 assert.match((await send(clients[20],'join')).error,/full/)
 const initial=await send(peers[0],'start')
 assert.ok(Number.isInteger(initial.game.weatherSeed))
 const players=initial.game.players
 assert.equal(players.length,20)
 assert.equal(players.filter(p=>p.team===0).length,10)
 await wait(initial.countdown+50)
 for(let seq=1;seq<=32;seq++){
   if(seq===14){
      const c=peers[17]
      c.ws.close()
      await connect(c)
      assert.equal((await send(c,'join')).seat,sessions[17].seat)
   }
   const states=await Promise.all(peers.map((c,i)=>send(c,'input',{seq,fwd:.3,yaw:players[sessions[i].seat].yaw,fire:seq%4===1})))
   for(const [i,r] of states.entries()){
     assert.equal(r.seat,sessions[i].seat)
     assert.equal(r.game.weatherSeed,initial.game.weatherSeed)
     assert.equal(r.game.players.length,20)
     assert.ok(!r.game.players.some(p=>p.bot||!Number.isFinite(p.x)))
   }
   await wait(60)
 }
 const {game}=await send(peers[0],'poll')
 assert.ok(game.players.every(p=>p.shots>0))
 console.log(JSON.stringify({transport:'local WebSocket',district:game.district,humanSeats:peers.length,inputs:32*peers.length,fullRejected:true,reconnected:true,shots:game.players.reduce((n,p)=>n+p.shots,0),gameMs:game.t}))
 await Promise.all(peers.map(c=>send(c,'leave')))
}finally{for(const c of clients)c.ws?.close()}
