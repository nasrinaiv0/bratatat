import jsQR from 'jsqr'
import {markerPose} from './marker.js'
self.onmessage=({data:{pixels,w,h,at,heading,invite}})=>{
 const code=jsQR(pixels,w,h,{inversionAttempts:'dontInvert'})
 if(invite){
  self.postMessage(code?.data?.slice(0,513)||null)
  return
 }
 const pose=code&&/^BR1-[a-zA-Z0-9_-]{16,48}$/.test(code.data)&&markerPose(code.location,w,h)
 self.postMessage(pose?{marker:code.data,pose,at,heading}:null)
}
