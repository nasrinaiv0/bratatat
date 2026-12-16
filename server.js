import {gzip} from 'node:zlib'
import {promisify} from 'node:util'
import { bindDuels } from './arcade/server.js'
import http from 'node:http'
import fs from 'node:fs'
import { WebSocketServer } from 'ws'
import { handle, memoryStore } from './rooms.js'
import { gameRequest } from './online-api.js'

import {relay} from './src/ar/voice-relay.js'
import {zones} from './src/ar/zones.js'
import {access} from './src/ar/access.js'
const store=memoryStore(zones(JSON.parse(process.env.AR_ZONES||'[]')))
const security=access(true)
// Structured moderation events go to the operator's log sink, never game clients.
const voice=relay(store,metadata=>console.warn(JSON.stringify({event:'voice-report',...metadata})))
const nativeOrigins=['capacitor://localhost','https://localhost']
function admit(body,address){
 if(!security.allow('frames:'+address,1500))return {error:'Connection limit reached.'}
 if(!security.verify(body))return {error:'Session expired. Please reconnect.'}
 if(!security.allow('seat:'+body?.key,64)||
   ['create','quick','join'].includes(body?.op)&&!security.allow('join:'+address,50))return {error:'Please wait and try again.'}
}
setInterval(()=>store.tick(),25).unref()
setInterval(store.purge,15000).unref()
const types={mp4:'video/mp4',glb:'model/gltf-binary',json:'application/json',md:'text/plain',js:'text/javascript',css:'text/css',html:'text/html',txt:'text/plain',woff:'font/woff',woff2:'font/woff2',png:'image/png',webp:'image/webp',webmanifest:'application/manifest+json'}
// The asset names contain a Vite content hash. Share in-flight work and
// compress each script once off the simulation thread, including the worker.
const compress=promisify(gzip),bundles=new Map()
function compressed(file){
 if(!bundles.has(file)){
   if(bundles.size>=32)bundles.delete(bundles.keys().next().value)
   bundles.set(file,fs.promises.readFile(file).then(data=>compress(data))
      .catch(error=>{bundles.delete(file);throw error}))
 }
 return bundles.get(file)
}
const server=http.createServer(async (req,res)=>{
 const path=req.url.split('?')[0]
 if(path.startsWith('/api/')){
  const origin=req.headers.origin
  if(nativeOrigins.includes(origin)){
   res.setHeader('Access-Control-Allow-Origin',origin)
   res.setHeader('Access-Control-Allow-Headers','Content-Type')
   res.setHeader('Access-Control-Allow-Methods','POST,GET,OPTIONS')
   res.setHeader('Vary','Origin')
   if(req.method==='OPTIONS')return res.writeHead(204).end()
  }else if(origin&&origin!=='https://'+req.headers.host&&origin!=='http://'+req.headers.host)return res.writeHead(403).end()
  if(!security.allow('api:'+req.socket.remoteAddress,600))return res.writeHead(429).end()
 }
 if(path==='/api/arena'){
   try{
    const result=await gameRequest(store,new Request('http://localhost/api/arena',{method:req.method,headers:req.headers,...(req.method==='POST'?{body:req,duplex:'half'}:{})}),body=>admit(body,req.socket.remoteAddress))
    res.writeHead(result.status,Object.fromEntries(result.headers))
    return res.end(await result.text())
   }catch{return res.writeHead(400).end()}
 }
 if(path==='/api/transport')return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify({websocket:true,camera:true,venues:!!store.zones.length,party:store.zones.some(z=>z.tags),...security.issue()}))
 const file='dist'+(path==='/'?'/index.html':path)
 if(!/^dist\/(?:(?:assets|maps|world\/(?:shared|davao|bgc))\/)?[\w.-]+$/.test(file)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile())return res.writeHead(404).end()
 const hashed=/^dist\/assets\/[\w.-]+-[\w-]{8}\.(?:js|css|woff2?)$/.test(file)
 const headers={'Content-Type':types[file.split('.').pop()]||'application/octet-stream',
   'Cache-Control':hashed?'public, max-age=31536000, immutable':'no-cache'}
 if(hashed&&/\.(js|css)$/.test(file)){
   headers.Vary='Accept-Encoding'
   const accepts=(req.headers['accept-encoding']||'').split(',').some(value=>{
     const match=value.match(/^\s*gzip\s*(?:;\s*q=([0-9.]+))?\s*$/i)
     return match&&(match[1]==null||Number(match[1])>0)
   })
   if(accepts){
     try{
       const data=await compressed(file)
       res.writeHead(200,{...headers,'Content-Encoding':'gzip','Content-Length':data.length})
       return res.end(data)
     }catch{return res.writeHead(500).end()}
   }
 }
 res.writeHead(200,headers)
 fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res)
})
const wss=new WebSocketServer({noServer:true,maxPayload:2048,perMessageDeflate:{threshold:1536,serverNoContextTakeover:true,zlibDeflateOptions:{level:2}}})
const duels=new WebSocketServer({noServer:true,maxPayload:512})
bindDuels(duels,security)
server.on('upgrade',(req,socket,head)=>{
 const path=req.url.split('?')[0], origin=req.headers.origin
 const target=path==='/arena'?wss:path==='/duel'?duels:null
 if(!target || !security.allow('ws:'+req.socket.remoteAddress,80))return socket.destroy()
 if(origin&&!nativeOrigins.includes(origin)&&origin!=='https://'+req.headers.host&&origin!=='http://'+req.headers.host)return socket.destroy()
 target.handleUpgrade(req,socket,head,ws=>target.emit('connection',ws,req))
})
wss.on('connection',(socket,req)=>{
 const address=req.socket.remoteAddress
 socket.on('error',()=>socket.terminate())
 let audio
 socket.on('message',async (raw,binary)=>{
  try{
   if(audio)return audio(raw,binary)
   if(binary)return socket.close(1008)
   const body=JSON.parse(raw)
   const error=admit(body,address)
   if(body?.op==='voice'){
    if(error)return socket.close(1008)
    audio=voice.attach(socket,body)
    return
   }
   const data=error||await handle(store,body)
   if(socket.readyState===1)socket.send(JSON.stringify(data))
  }catch{socket.close()}
 })
})
server.listen(Number(process.env.PORT)||3000,'0.0.0.0')
