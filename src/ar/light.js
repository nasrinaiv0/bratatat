// Low-frequency, local exposure metering. No frame history.
export function lightMeter(video){
 const canvas=document.createElement('canvas')
 canvas.width=8;canvas.height=6
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 let next=0
 const sample={brightness:1,warmth:0}
 return now=>{
  if(now<next||video.readyState<2)return sample
  next=now+400
  ctx.drawImage(video,0,0,8,6)
  const data=ctx.getImageData(0,0,8,6).data
  let r=0,g=0,b=0
  for(let i=0;i<data.length;i+=4){r+=data[i];g+=data[i+1];b+=data[i+2]}
  const brightness=.48+(r+2*g+b)/(48*255*4)
  sample.brightness+=(brightness-sample.brightness)*.28
  sample.warmth+=((r-b)/(48*255)-sample.warmth)*.25
  return sample
 }
}
