import Decoder from '#qr-worker'
import {wrap} from '../../rules.js'

// At most one small local camera frame in flight. The decoder returns only
// tag identifiers and marker-relative view geometry. Never send video.
export function session(video,onReady,onFailure){
 const worker=new Decoder()
 const canvas=document.createElement('canvas')
 const ctx=canvas.getContext('2d',{willReadFrequently:true,alpha:false})
 let stopped=false,busy=false,watch,refresh,fix,sent=0,marker,pose,last=-Infinity
 let permission,candidate,started=false,heading,sample,lastVideo=-1,stable=0
 let crop,portrait,lastScan=-Infinity,videoCallback,loop
 const begin=performance.now()
 const fail=reason=>{if(!stopped){stop();onFailure(reason)}}
 function locate(){
  if(stopped)return
  if(watch!=null)navigator.geolocation.clearWatch(watch)
  watch=navigator.geolocation.watchPosition(({coords:c,timestamp})=>{
   if(stopped)return
   if(c.speed>2.2||c.mocked)return fail('Stay stationary in the authorized play area.')
   if(c.accuracy>25||c.accuracy<=0||Date.now()-timestamp>15000){
    if(started)fail('Location accuracy lost. Session ended.')
    return
   }
   fix={lat:c.latitude,lon:c.longitude,accuracy:c.accuracy,at:timestamp,speed:c.speed}
   clearTimeout(refresh);refresh=setTimeout(locate,6000)
   check()
  },()=>fail('Location unavailable. Camera Party requires precise location.'),{enableHighAccuracy:true,maximumAge:0,timeout:12000})
 }
 const locked=()=>stable>=2&&performance.now()-last<500&&!document.hidden&&
   !video.paused&&video.readyState>=2&&video.srcObject?.active&&
   !video.srcObject.getVideoTracks()[0]?.muted&&!!fix&&Date.now()-fix.at<15000
 navigator.permissions?.query({name:'geolocation'}).then(status=>{
  if(stopped)return
  permission=status
  permission.onchange=()=>{if(status.state==='denied')fail('Location permission revoked. Session ended.')}
 }).catch(()=>{})
 function check(){
  if(!started&&locked()){started=true;onReady()}
 }
 worker.onmessage=({data})=>{
  busy=false
  if(stopped)return
  if(!data||data.at<performance.now()-500||marker&&data.marker!==marker||
    portrait!==(innerHeight>innerWidth)){stable=0;crop=null;return}
  crop=data.crop
  if(candidate!==data.marker){stable=0;candidate=data.marker}
  const next=data.pose
  if(!pose||data.at-last>800||Math.hypot(next.x-pose.x,next.y-pose.y,next.z-pose.z)>2.2)stable=0
  if(stable){
   const alpha=Math.hypot(next.x-pose.x,next.y-pose.y)>.1?.9:.46
   for(const k of ['x','y','z'])next[k]=pose[k]+(next[k]-pose[k])*alpha
  }
  pose=next;sample=data.heading;last=data.at;stable++
  if(stable>=2)marker=data.marker
  check()
 }
 worker.onerror=()=>fail('Marker tracking unavailable.')
 function scan(){
  const at=performance.now()
  if(!started&&at-begin>35000)return fail('No valid tag and location. Check the other player’s tag and try again.')
  if(started&&(!fix||Date.now()-fix.at>=15000))return fail('Location expired. Session ended.')
  if(started&&at-last>15000)return fail('Marker lost. Session ended.')
  if(busy||at-lastScan<78||document.hidden||video.readyState<2||!video.videoWidth||video.currentTime===lastVideo)return
  lastScan=at
  const rotated=innerHeight>innerWidth
  if(rotated!==portrait){crop=null;stable=0;portrait=rotated}
  const w=640,h=Math.round(w*Math.min(innerWidth,innerHeight)/Math.max(innerWidth,innerHeight))
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;stable=0;crop=null}
  if(at-last>360)crop=null
  const scale=Math.max((portrait?h:w)/video.videoWidth,(portrait?w:h)/video.videoHeight)
  const width=video.videoWidth*scale,height=video.videoHeight*scale
  const x=crop?.x??0,y=crop?.y??0
  const rw=crop?.width??w,rh=crop?.height??h
  ctx.setTransform(1,0,0,1,w/2-x,h/2-y)
  if(portrait)ctx.rotate(-Math.PI/2)
  ctx.drawImage(video,-width/2,-height/2,width,height)
  const pixels=ctx.getImageData(0,0,rw,rh).data
  busy=true;lastVideo=video.currentTime
  worker.postMessage({pixels,w,h,at,heading,crop},[pixels.buffer])
 }
 // Scan new frames only. The timer still enforces permission and tracking
 // deadlines when the video pipeline stalls or is suspended.
 if(video.requestVideoFrameCallback){
   function next(){
     scan()
     if(!stopped)videoCallback=video.requestVideoFrameCallback(next)
   }
   videoCallback=video.requestVideoFrameCallback(next)
 }
 loop=setInterval(scan,videoCallback!=null?450:100)
 function stop(){
  if(stopped)return
  stopped=true;clearInterval(loop);clearTimeout(refresh)
  if(videoCallback!=null)video.cancelVideoFrameCallback?.(videoCallback)
  if(watch!=null)navigator.geolocation.clearWatch(watch)
  if(permission)permission.onchange=null
  worker.terminate();fix=marker=pose=null
  video.pause();video.srcObject=null
 }
 locate()
 return {stop,locked,video,
  heading(value){heading=value},
  ray(){return pose?.ray},
  eye(){
   if(!pose)return {x:0,y:0,z:0,yaw:0,pitch:0}
   if(!heading||!sample||performance.now()-last>300)return pose
   const d=12-pose.z
   const dx=wrap(heading.yaw-sample.yaw),dy=heading.pitch-sample.pitch
   if(Math.abs(dx)>.3||Math.abs(dy)>.3)return pose
   return {...pose,x:pose.x+d*dx,y:pose.y+d*dy}
  },
  packet(initial){
   const now=Date.now(),data={locked:locked()}
   if(fix&&marker&&(initial||now-sent>=4000)){
    data.proof={marker,fix};sent=now
   }
   return data
  }
 }
}
