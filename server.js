import http from 'node:http'
import fs from 'node:fs'
import { WebSocketServer } from 'ws'
import { handle, memoryStore } from './rooms.js'
import { gameRequest } from './online-api.js'

const store=memoryStore()
setInterval(store.purge,15000).unref()
const types={mp4:'video/mp4',glb:'model/gltf-binary',json:'application/json',md:'text/plain',js:'text/javascript',css:'text/css',html:'text/html',txt:'text/plain',woff:'font/woff',woff2:'font/woff2',png:'image/png',webp:'image/webp',webmanifest:'application/manifest+json'}
const server=http.createServer(async (req,res)=>{
 const path=req.url.split('?')[0]
 if(path==='/api/arena'){
   try{
    const result=await gameRequest(store,new Request('http://localhost/api/arena',{method:req.method,headers:req.headers,...(req.method==='POST'?{body:req,duplex:'half'}:{})}))
    res.writeHead(result.status,Object.fromEntries(result.headers))
    return res.end(await result.text())
   }catch{return res.writeHead(400).end()}
 }
 if(path==='/api/transport')return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end('{"websocket":true}')
 const file='dist'+(path==='/'?'/index.html':path)
 if(!/^dist\/(?:(?:assets|maps|world\/(?:shared|davao|bgc))\/)?[\w.-]+$/.test(file)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile())return res.writeHead(404).end()
 res.writeHead(200,{'Content-Type':types[file.split('.').pop()]||'application/octet-stream','Cache-Control':'no-cache'})
 fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res)
})
const wss=new WebSocketServer({server,path:'/arena',maxPayload:2048,perMessageDeflate:{threshold:1536,serverNoContextTakeover:true,zlibDeflateOptions:{level:2}}})
wss.on('connection',socket=>{
 socket.on('error',()=>socket.terminate())
 socket.on('message',async raw=>{
  try{
   const data=await handle(store,JSON.parse(raw))
   if(socket.readyState===1)socket.send(JSON.stringify(data))
  }catch{socket.close()}
 })
})
server.listen(Number(process.env.PORT)||3000,'0.0.0.0')
