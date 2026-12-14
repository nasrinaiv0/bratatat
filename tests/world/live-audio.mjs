// Real relay, synthetic 20 ms frames. No microphone required.
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import assert from 'node:assert/strict'
import {WebSocket} from 'ws'
const server=spawn(process.execPath,['server.js'],{env:{...process.env,NODE_ENV:'production',PORT:3112}})
const url='http://127.0.0.1:3112/api/'
const peers=[]
let report=''
server.stderr.on('data',d=>report+=d)
try{
 await delay(550)
 const auth=await Promise.all([1,2,3].map(async()=>await (await fetch(url+'transport')).json()))
 let room
 async function command(i,op,more={}){
  const response=await fetch(url+'arena',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...auth[i],room,op,...more})})
  return response.json()
 }
 assert((await command(0,'create',{signature:'fake'})).error)
 room=(await command(0,'create')).room
 assert.equal((await command(1,'join')).seat,2)
 assert.equal((await command(2,'join')).seat,1)
 await command(0,'start')
 const wait=p=>once(p,'message',{signal:AbortSignal.timeout(2000)})
 for(const a of auth){
  const p=new WebSocket('ws://127.0.0.1:3112/arena')
  peers.push(p)
  await once(p,'open')
  p.send(JSON.stringify({...a,op:'voice',room}))
  assert(JSON.parse((await wait(p))[0]).connected)
 }
 let other=0,team=0
 peers[2].on('message',()=>other++)
 peers[1].on('message',(_,binary)=>{if(binary)team++})
 peers[0].send(Buffer.alloc(320,11))
 const [bytes]=await wait(peers[1])
 assert.equal(bytes.length,321);assert.equal(bytes[0],0)
 peers[1].send(JSON.stringify({op:'report',to:0}))
 assert.equal(JSON.parse((await wait(peers[1]))[0]).op,'report')
 peers[0].send(Buffer.alloc(320,11))
 await delay(150)
 assert.equal(team,1);assert.equal(other,0)
 assert(report.includes('voice-report')&&!report.includes(auth[0].key))
 console.log('Signed HTTP sessions, team-only voice relay, report and block passed')
}finally{peers.forEach(p=>p.close());server.kill()}
