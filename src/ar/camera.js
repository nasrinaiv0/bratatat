import {watchVenue} from './location.js'
import {prepareKit} from './kit.js'
import {floorTracking,supportsWorldTracking} from './tracking.js'
import Decoder from '#qr-worker'
import {invitationCode} from './invite.js'

const rear={video:{facingMode:{exact:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false}
const release=stream=>stream?.getTracks().forEach(t=>t.stop())

export function scanRoom(video,origin,found,notify){
 const worker=new Decoder(),canvas=document.createElement('canvas')
 const ctx=canvas.getContext('2d',{willReadFrequently:true,alpha:false})
 let closed=false,busy=false,timer,last=-1,stream
 function stop(){
  if(closed)return
  closed=true;clearInterval(timer);worker.terminate()
  release(stream);video.srcObject=null
 }
 function fail(){
  if(closed)return
  stop();notify('Camera unavailable. Enter the room code instead.')
 }
 worker.onerror=fail
 worker.onmessage=({data})=>{
  busy=false
  if(closed||!data)return
  const code=invitationCode(data,origin)
  if(!code)return notify('Use a Camera Party invite from this game server.')
  stop();found(code)
 }
 function scan(){
  if(closed||busy||video.readyState<2||!video.videoWidth||video.currentTime===last)return
  const w=video.videoWidth,h=video.videoHeight
  const scale=Math.min(1,800/Math.max(w,h))
  const width=Math.round(w*scale),height=Math.round(h*scale)
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
  ctx.drawImage(video,0,0,width,height)
  const pixels=ctx.getImageData(0,0,width,height).data
  last=video.currentTime;busy=true
  worker.postMessage({pixels,w:width,h:height,invite:true},[pixels.buffer])
 }
 navigator.mediaDevices.getUserMedia(rear).then(async feed=>{
  if(closed)return release(feed)
  stream=feed;video.srcObject=feed
  feed.getVideoTracks()[0].onended=fail
  await video.play()
  if(!closed)timer=setInterval(scan,135)
 }).catch(fail)
 return stop
}

// Private lobbies can exchange an invitation before any sensor is opened.
// Group play needs a fresh fix, a live camera and a responsive foreground app.
// The scanner above is stopped before any location request.
export function roomSession(onFailure){
 let stopped=false,stream,stopVenue,fix,limit,lastSent=0,started=false,motion=true
 let spatial,endAlignment
 let video=document.createElement('video'),frame=-1,lastFrame=0
 video.muted=true;video.playsInline=true;video.autoplay=true
 function stop(){
  stopped=true
  clearTimeout(limit);stopVenue?.()
  endAlignment?.();spatial?.stop()
  release(stream);video.srcObject=null;stream=null;fix=null
 }
 function fail(reason){
  if(stopped)return
  stop();onFailure(reason)
 }
 function locked(){
  if(stopped||!motion||document.hidden||!fix||Date.now()-fix.at>=15000)return false
  if(spatial&&!spatial.pose())return false
  if(spatial?.native)return true
  if(!stream||video.paused||video.readyState<2||!stream.active||stream.getVideoTracks()[0]?.muted)return false
  if(video.currentTime!==frame){frame=video.currentTime;lastFrame=performance.now()}
  return performance.now()-lastFrame<1400
 }
 async function prepare(ready,{align,gyro}={}){
  if(started||stopped)return
  started=true
  prepareKit()
  limit=setTimeout(()=>fail('Camera or location timed out. Check permissions and try again.'),35000)
  try{
   const feed=await navigator.mediaDevices.getUserMedia(rear)
   if(stopped)return release(feed)
   stream=feed
   if(align){
    const useNative=await supportsWorldTracking()
    if(stopped)return
    if(!useNative&&!gyro)return fail('Floor alignment needs motion access. Enable it or choose virtual stations.')
    // The platform AR session owns the camera exclusively. Release the
    // permission stream before handing the camera to ARKit or ARCore.
    if(useNative){release(stream);stream=null}
    spatial=floorTracking(useNative,fail)
   }
   if(stream){
    video.srcObject=stream
    stream.getVideoTracks()[0].onended=()=>fail('Camera access lost.')
    await video.play()
    if(stopped)return
   }
   stopVenue=watchVenue(async current=>{
     if(stopped)return
     fix=current
     clearTimeout(limit)
     if(!ready)return
     const done=ready;ready=null
     if(!align)return done(stream)
     // Finish system permission prompts before opening the exclusive
     // world-tracking session behind the WebView.
     try{await spatial.open()}catch{return fail('Unable to start world tracking. Use virtual stations or check your AR service.')}
     if(!stopped)endAlignment=align(spatial,video,()=>{if(!stopped)done(stream)})
   },fail)
  }catch{fail('Rear camera unavailable. Check device permissions.')}
 }
 return {prepare,locked,stop,get spatial(){return spatial},
  attach(el){video.srcObject=null;video=el;video.srcObject=stream;frame=-1},
  motion(ok){motion=ok},
  packet(initial){
   const data={locked:locked()}
   if(initial&&spatial?.pad)data.pad=spatial.pad
   if(fix&&(initial||Date.now()-lastSent>=4000)){
    data.proof={fix};lastSent=Date.now()
   }
   return data
  }
 }
}
