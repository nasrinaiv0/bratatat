import {gameRequest,sqlStore} from './online-api.js'
const files=__ASSETS__
export default {
 async fetch(req,env){
  let path=new URL(req.url).pathname
  if(path==='/api/arena')return gameRequest(sqlStore(env.DB),req)
  if(path==='/api/transport')return Response.json({websocket:false})
  if(path==='/')path='/index.html'
  const f=files[path]
  if(!f)return new Response('Not found',{status:404})
  const [type,base64]=f
  const body=Uint8Array.from(atob(base64),s=>s.charCodeAt(0))
  return new Response(body,{headers:{'Content-Type':type,'Cache-Control':path.startsWith('/assets/')?'public,max-age=31536000,immutable':'no-cache'}})
 }
}
