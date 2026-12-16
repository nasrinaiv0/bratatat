import {cameraProtocol,expandCamera} from './src/ar/wire.js'
import {endpoint,websocketURL} from './native.js'
// Both transports exchange one authoritative snapshot per input. At most one
// request per client is in flight. Event cursors make a retry idempotent.
function transport(){
 let socket,answer,abort,identity
 const drop=()=>{
   if(socket){socket.onmessage=socket.onerror=socket.onclose=null;socket.close();socket=null}
   if(answer)answer.reject(new Error('Disconnected'))
   answer=null
 }
 const open=async()=>{
   try{
    const info=await fetch(endpoint('/api/transport'),{cache:'no-store',signal:AbortSignal.timeout(4000)})
    const data=info.ok&&await info.json()
    if(!identity&&data.key)identity={key:data.key,expires:data.expires,signature:data.signature}
    if(data.websocket){
     await new Promise((resolve,reject)=>{
      const url=websocketURL()
      const ws=socket=new WebSocket(url)
      const timeout=setTimeout(()=>reject(new Error('Timeout')),2400)
      ws.onopen=()=>{clearTimeout(timeout);resolve()}
      ws.onerror=ws.onclose=()=>{clearTimeout(timeout);reject(new Error('Disconnected'));drop()}
      ws.onmessage=e=>{
        const current=answer;answer=null
        try{current?.resolve(JSON.parse(e.data))}catch{current?.reject(new Error('Unreadable response'))}
      }
     })
    }
   }catch{drop()}
 }
 async function send(body){
   const data=JSON.stringify(body)
   if(socket?.readyState===1){
     const timeout=setTimeout(drop,2000)
     try{
      return await new Promise((resolve,reject)=>{answer={resolve,reject};socket.send(data)})
     }finally{clearTimeout(timeout)}
   }
   abort=new AbortController()
   const timeout=setTimeout(()=>abort.abort(),5000)
   try{
     const res=await fetch(endpoint('/api/arena'),{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:data,signal:abort.signal})
     if(!res.ok)throw new Error('Unavailable')
     return await res.json()
   }finally{clearTimeout(timeout)}
 }
 return {open,send,identity:()=>identity,close(){drop();abort?.abort()},fast:()=>socket?.readyState===1}
}
export function connect(join,read,receive,lost,tracker){
 const conn=transport()
 const key=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
 let baseline,lastOpen=0,rtt=0
 let room=join.room,seq=0,since=0,stopped=false,playing=false,busy=true,timer,failures=0
 const queue=[join]
 const plan=(ms)=>{
   clearTimeout(timer)
   timer=setTimeout(pump,ms)
 }
 async function pump(){
   if(stopped||busy)return
   if(tracker&&join.mode!=='camera'&&queue[0]===join&&!tracker.locked())return plan(100)
   if(!conn.fast()&&playing&&performance.now()-lastOpen>12000){
     busy=true;lastOpen=performance.now()
     await conn.open();busy=false
     if(stopped)return conn.close()
   }
   const start=performance.now()
   busy=true
   const command=queue.shift()||(playing?{...read(),seq:++seq,op:'input'}:{op:'poll'})
   const message={mode:join.mode,...command,room,key,since,...conn.identity(),...tracker?.packet(!playing&&command.op!=='poll'||failures>0)}
   try{
     if(baseline&&!failures)message.codec=cameraProtocol
     let reply=await conn.send(message)
     if(reply.codec)reply=expandCamera(reply,baseline)
     else if(reply.game?.ar)baseline=reply
     if(stopped)return
     busy=false
     if(reply.error||reply.cancel)return lost(reply.cancel?'The other player left.':reply.error)
     if(reply.retry){
       queue.unshift(command)
       return plan(28+Math.random()*18)
     }
     failures=0;room=reply.room
     if(reply.game){playing=true;since=reply.game.seq}
     reply.latency=Math.round(performance.now()-start)
     rtt=rtt?.82*rtt+.18*reply.latency:reply.latency
     receive(reply,conn.identity())
     if(stopped||reply.game?.over)return
     const interval=playing?(reply.teamSize===10?(conn.fast()?60:150):conn.fast()?32:105):tracker?260:540
     plan(queue.length?0:Math.max(5,Math.max(interval,Math.min(130,rtt*1.1))-(performance.now()-start)))
   }catch{
     baseline=null
     busy=false
     if(stopped)return
     if(++failures>3||!room)return lost('Could not reach the game server.')
     // Never replay a stale pose or a held fire after a disconnect.
     if(command.op!=='input')queue.unshift(command)
     if(!conn.fast()){
       busy=true;await conn.open();busy=false
       if(stopped)return conn.close()
     }
     plan(200*failures)
   }
 }
 conn.open().then(()=>{lastOpen=performance.now();busy=false;if(stopped)conn.close();else pump()})
 return {
  recover(){if(!busy&&!stopped)plan(0)},
  action(op){if(stopped)return;queue.push({op,consent:op==='ready'});if(!busy)plan(0)},
  close(){
   if(stopped)return
   stopped=true;clearTimeout(timer);conn.close()
   if(room)fetch(endpoint('/api/arena'),{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({room,key,...conn.identity(),op:'leave'})}).catch(()=>{})
  },
 }
}
