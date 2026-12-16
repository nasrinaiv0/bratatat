import jsQR from 'jsqr'
import {frameCorners,markerPose,tagWindow} from './marker.js'
self.onmessage=({data:{pixels,w,h,at,heading,invite,crop}})=>{
 const code=jsQR(pixels,crop?.width??w,crop?.height??h,{inversionAttempts:'dontInvert'})
 if(invite){
  self.postMessage(code?.data?.slice(0,513)||null)
  return
 }
 if(!code||!/^BR1-[a-zA-Z0-9_-]{16,48}$/.test(code.data))return self.postMessage(null)
 const corners=crop?frameCorners(code.location,crop.x,crop.y):code.location
 const pose=markerPose(corners,w,h)
 self.postMessage(pose?{marker:code.data,pose,at,heading,crop:tagWindow(corners,w,h)}:null)
}
