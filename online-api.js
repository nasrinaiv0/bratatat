import { handle } from './rooms.js'
const values=r=>[r.v,JSON.stringify(r),r.quick&&!r.game&&!r.cancel&&r.members.length?1:null,Date.now()]
export function sqlStore(db){
 return {
  async read(id){
   const found=await db.prepare('SELECT state FROM matches WHERE id=?').bind(id).first()
   return found?JSON.parse(found.state):null
  },
  async create(r){
   const now=Date.now()
   const result=await db.batch([
    db.prepare('DELETE FROM matches WHERE updated<? OR (waiting=1 AND updated<?)').bind(now-1800000,now-12500),
    db.prepare('INSERT OR IGNORE INTO matches (version,state,waiting,updated,id) VALUES (?,?,?,?,?)').bind(...values(r),r.id)
   ])
   return result[1].meta.changes===1
  },
  async write(r,previous){
   const result=await db.prepare('UPDATE matches SET version=?,state=?,waiting=?,updated=? WHERE id=? AND version=?').bind(...values(r),r.id,previous).run()
   return result.meta.changes===1
  },
  async find(now){
   const row=await db.prepare('SELECT id FROM matches WHERE waiting=1 AND updated>=?').bind(now-12500).first()
   return row?.id
  }
 }
}
export async function gameRequest(store,request,admit){
 if(request.method!=='POST'||!request.headers.get('content-type')?.includes('application/json'))return new Response('JSON required',{status:400})
 if(Number(request.headers.get('content-length'))>2048)return new Response('',{status:413})
 // The HTTP fallback has the same wire-size budget as a WebSocket frame.
 // Proxies and streaming clients can legitimately omit Content-Length.
 if(!request.body)return new Response('',{status:400})
 const reader=request.body.getReader(),decoder=new TextDecoder()
 let total=0,raw=''
 try{
  while(true){
   const {done,value}=await reader.read()
   if(done)break
   total+=value.byteLength
   if(total>2048){
    reader.cancel().catch(()=>{})
    return new Response('',{status:413})
   }
   raw+=decoder.decode(value,{stream:true})
  }
  raw+=decoder.decode()
 }finally{reader.releaseLock()}
 let message
 try{message=JSON.parse(raw)}catch{return new Response('',{status:400})}
 const data=admit?.(message)||await handle(store,message)
 return Response.json(data,{headers:{'Cache-Control':'no-store'}})
}
