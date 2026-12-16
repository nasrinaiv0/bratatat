import {decodeBytes} from '../../assets.js'
import * as T from 'three'

// A single muted, inline video for the district. Use a local Blob to keep
// Safari's byte range requests off the network in the installed PWA.
export function avenueFilm(){
 const video=document.createElement('video')
 video.muted=video.defaultMuted=video.playsInline=video.loop=true
 video.preload='auto'
 video.setAttribute('playsinline','')
 const texture=new T.VideoTexture(video)
 texture.colorSpace=T.SRGBColorSpace
 texture.generateMipmaps=false
 const amount={value:0}
 let closed=false,url='',wanted=true,pending=false
 const controller=new AbortController()
 function resume(){
   if(!wanted||closed||!url||pending||!video.paused||document.hidden)return
   pending=true
   video.play().catch(()=>{}).finally(()=>{pending=false})
 }
 function visibility(){
   if(document.hidden||!wanted)video.pause()
   else resume()
 }
 document.addEventListener('visibilitychange',visibility,{signal:controller.signal})
 document.addEventListener('pointerdown',resume,{passive:true,signal:controller.signal})
 async function open(){
   const path='bgc/avenue.mp4',embedded=window.brWorld?.[path]
   try{
     const payload=embedded?decodeBytes(embedded):
        await fetch('/world/'+path,{signal:controller.signal}).then(response=>{
          if(!response.ok)throw Error('Missing avenue film')
          return response.arrayBuffer()
        })
     if(closed)return
     url=URL.createObjectURL(new Blob([payload],{type:'video/mp4'}))
     video.src=url
     resume()
   }catch(e){if(!closed)console.warn('Using procedural LED animation',e)}
 }
 let last=-1
 return {texture,amount,video,ready:open(),update(visible,t){
    if(visible!==wanted){wanted=visible;visibility()}
    amount.value=video.readyState>=2&&!video.error?1:0
    // When a match is paused its render loop sleeps. A player gesture can
    // also retry a browser-blocked autoplay without disrupting the game.
    if(wanted&&t-last>1700){last=t;resume()}
 },dispose(){
   closed=true
   controller.abort()
   video.pause()
   video.removeAttribute('src')
   video.load()
   texture.dispose()
   if(url)URL.revokeObjectURL(url)
 }}
}
