// Reduce 48 pixels to a hemispherical fill and a broad key light. No frame
// history, object classification, storage or transport of video samples.
export function irradiance(data) {
 let red=0,blue=0,top=0,bottom=0,left=0,right=0
 for(let i=0;i<48;i++){
   const p=i*4,r=data[p],g=data[p+1],b=data[p+2]
   const luminance=(r+2*g+b)/(4*255*24)
   red+=r;blue+=b
   if(i<24)top+=luminance
   else bottom+=luminance
   if(i%8<4)left+=luminance
   else right+=luminance
 }
 return {
   brightness:.48+(top+bottom)*.5,warmth:(red-blue)/(48*255),
   sky:.12+top*.95,ground:.065+bottom*.7,
   x:(right-left)*2-.18,y:.54+(top-bottom)*1.38
 }
}
export function lightMeter(video){
 const canvas=document.createElement('canvas')
 canvas.width=8;canvas.height=6
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 let next=0,frame=-1
 const sample={brightness:1,warmth:0,x:-.18,y:.54,sky:.62,ground:.42}
 return now=>{
  if(now<next||video.readyState<2||!video.videoWidth||!video.videoHeight||video.currentTime===frame)return sample
  next=now+400;frame=video.currentTime
  // Use the same portrait rotation and cover crop as the local video.
  const vertical=innerHeight>innerWidth
  const w=vertical?innerHeight:innerWidth,h=vertical?innerWidth:innerHeight
  const scale=Math.max(innerWidth/video.videoWidth,innerHeight/video.videoHeight)
  const vw=video.videoWidth*scale,vh=video.videoHeight*scale
  ctx.setTransform(8/w,0,0,6/h,4,3)
  if(vertical)ctx.rotate(-Math.PI/2)
  ctx.drawImage(video,-vw/2,-vh/2,vw,vh)
  const estimate=irradiance(ctx.getImageData(0,0,8,6).data)
  for(const key in estimate)sample[key]+=(estimate[key]-sample[key])*.28
  return sample
 }
}
