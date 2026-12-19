// Run after npm run build. Ten real independent WebSockets with simulated
// room-local controls and a synthetic venue on a disposable loopback server.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
import {WebSocket} from 'ws'
import {expandCamera,cameraProtocol} from '../../src/ar/wire.js'

const port=process.env.TEST_CAMERA_PORT||3128
const url='http://127.0.0.1:'+port
const service=spawn(process.execPath,['server.js'],{
 env:{...process.env,PORT:String(port),NODE_ENV:'production',AR_ZONES:JSON.stringify([{lat:0,lon:0,radius:36}])},
 stdio:['ignore','ignore','inherit']
})
const clients=Array.from({length:11},(_,index)=>({index,seq:0,since:0}))
const pending=[],sizes=[],rawSizes=[]
let room
const credentials=()=>fetch(url+'/api/transport').then(res=>res.json())
const proof=()=>({fix:{lat:0,lon:0,at:Date.now(),accuracy:3}})
async function connect(c){
 if(!c.auth){
   const {key,expires,signature}=await credentials()
   c.auth={key,expires,signature}
 }
 c.ws=new WebSocket(url.replace('http','ws')+'/arena',{
   origin:c.index%2?'capacitor://localhost':'https://localhost'
 })
 await once(c.ws,'open')
}
async function send(c,op,extra={},measure=false){
 const result=once(c.ws,'message',{signal:AbortSignal.timeout(6000)})
 const start=performance.now()
 c.ws.send(JSON.stringify({mode:'camera',room,op,consent:true,locked:true,...c.auth,
  seq:++c.seq,since:c.since,stamp:c.state?.game.t,...extra}))
 const [bytes]=await result
 const elapsed=performance.now()-start
 const reply=JSON.parse(bytes)
 if(reply.error)return reply
 assert.ok(!reply.retry)
 assert.doesNotMatch(bytes.toString(),/"(proof|until|locked|pad|fix|lat|lon|signature|surface|anchors|key|offset|image|marker|frameData)":/)
 if(!reply.game&&!reply.codec)return reply
 const snap=reply.codec?expandCamera(reply,c.baseline):reply
 if(!reply.codec)c.baseline=reply
 const g=snap.game
 assert.equal(snap.seat,c.index)
 assert.equal(g.players.length,10)
 assert.ok(g.players.every(p=>!p.bot&&p.core&&p.hp<=100&&p.armor<=100&&p.ammo<=p.capacity))
 assert.equal(g.district,'')
 assert.equal(g.t%25,0)
 if(measure){
   assert.equal(reply.codec,cameraProtocol)
   pending.push(elapsed);sizes.push(bytes.length);rawSizes.push(Buffer.byteLength(JSON.stringify(snap)))
 }
 c.since=g.seq
 c.state=snap
 return snap
}
const percentile=(sorted,p)=>+sorted[Math.min(sorted.length-1,Math.floor(sorted.length*p))].toFixed(2)
const mean=arr=>Math.round(arr.reduce((sum,v)=>sum+v,0)/arr.length)
try{
 let ready=false
 for(let i=0;i<100;i++){
   if(service.exitCode!=null)throw Error('Local test service did not start')
   try{ready=(await credentials()).venues;if(ready)break}catch{}
   await delay(50)
 }
 assert.ok(ready)
 await Promise.all(clients.map(connect))
 const players=clients.slice(0,10)
 const host=players[0]
 const intro=await send(host,'create',{playlist:'teams'})
 room=intro.room
 assert.equal(intro.capacity,10)
 const accepted=[]
 for(const c of players.slice(1))accepted.push(await send(c,'join'))
 assert.equal(new Set(accepted.map(s=>s.seat)).size,9)
 assert.match((await send(clients[10],'join')).error,/full/i)
 await send(host,'ready',{proof:proof()})
 await Promise.all(players.slice(1).map(c=>send(c,'ready',{proof:proof()})))
 await send(host,'start')
 do{
   await delay(210)
   await Promise.all(players.map(c=>send(c,'poll')))
 }while(host.state.countdown>0)
 const timeline=performance.now()
 for(let n=0;n<75;n++){
    await Promise.all(players.map(c=>send(c,'input',{codec:cameraProtocol,
      yaw:c.index%2?Math.PI:0,pitch:0,fire:n<18||n>44,deploy:n===4,hp:999,ammo:999,score:99999},true)))
    await delay(Math.max(0,timeline+32*(n+1)-performance.now()))
 }
 const activeMs=Math.round(performance.now()-timeline)
 const g=host.state.game
 assert.ok(g.players.every(p=>p.shots>0&&p.score<99999))
 assert.ok(g.players.some(p=>p.hits>0))
 assert.ok(mean(sizes)<mean(rawSizes)*.68)
 const away=players.at(-1),others=players.slice(0,-1)
 away.ws.terminate()
 const deadline=performance.now()+3500
 while(!host.state.game.suspended&&performance.now()<deadline){
   await delay(135)
   await Promise.all(others.map(c=>send(c,'poll')))
 }
 assert.equal(host.state.game.suspended,true)
 const before=host.state.game
 await delay(300)
 const frozen=await send(host,'input',{tap:true,fire:true,yaw:0,pitch:0})
 assert.equal(frozen.game.t,before.t)
 assert.deepEqual(frozen.game.scores,before.scores)
 await connect(away)
 const resumed=await send(away,'join',{proof:proof()})
 assert.deepEqual(resumed.game.scores,before.scores)
 assert.equal(resumed.seat,9)
 await delay(150)
 const after=await send(host,'poll')
 assert.equal(after.game.suspended,false)
 assert.ok(after.game.t>before.t)
 assert.ok(!after.game.players.some(p=>p.bot))
 // Revoking camera consent must invalidate this seat, with no AI replacement.
 await send(away,'leave')
 const left=await send(host,'poll')
 assert.equal(left.game.players.at(-1).left,true)
 assert.equal(left.game.players.at(-1).hp,0)
 await Promise.all(others.map(c=>send(c,'leave')))
 pending.sort((a,b)=>a-b)
 console.log(JSON.stringify({environment:'Node loopback, synthetic controls',mode:'5v5 Team Battle',
   sockets:10,frames:sizes.length,active_ms:activeMs,tick_ms:25,
   compact_mean_bytes:mean(sizes),full_mean_bytes:mean(rawSizes),
   saving_pct:+((1-mean(sizes)/mean(rawSizes))*100).toFixed(1),
   rtt_median_ms:percentile(pending,.5),rtt_p95_ms:percentile(pending,.95),
   shots:g.players.reduce((n,p)=>n+p.shots,0),hits:g.players.reduce((n,p)=>n+p.hits,0),
   freeze:true,rejoined:true,noBotReplacement:true}))
}finally{
 for(const c of clients)c.ws?.terminate()
 service.kill()
}
