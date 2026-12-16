// Targets are presentation ceilings. Physics and server time stay independent.
export const fpsOptions=[30,45,60,90,120]
export const presets=[
 {name:'Battery Saver',pixels:330000,ratio:.86,particles:.24,aa:false,detail:0},
 {name:'Low',pixels:530000,ratio:1,particles:.43,aa:false,detail:1},
 {name:'Medium',pixels:1050000,ratio:1.26,particles:.65,aa:false,detail:2},
 {name:'High',pixels:1750000,ratio:1.58,particles:.83,aa:true,detail:3},
 {name:'Ultra',pixels:2550000,ratio:2,particles:1,aa:true,detail:4},
 {name:'Cinematic',pixels:4100000,ratio:2.5,particles:1.25,aa:true,detail:5}
]
export function recommended(device,hardware){
 const cores=hardware.hardwareConcurrency||4,ram=hardware.deviceMemory||4
 if(device.lowMemory||cores<=2||ram<=2)return 0
 if(device.batterySaver||device.thermal>=2||ram<4)return 1
 if(cores>=8&&ram>=8)return 3
 return 2
}
export function tier(name,device,hardware){
 if(name==='Ultra Low')name='Battery Saver'
 if(name==='Balanced')name='Medium'
 return presets.find(p=>p.name===name)||presets[recommended(device,hardware)]
}
export function graphics(pref,device,hardware){
 const base=tier(pref.graphics,device,hardware)
 const levels=presets.map(p=>({...p,aa:p.aa&&pref.aa!==false,particles:pref.particles===false?0:p.particles}))
 const scale=[.65,.8,1].includes(pref.resolution)?pref.resolution:1
 const select=fpsOptions.includes(pref.fps)?pref.fps:60
 let cadence=select
 let last=0,deadline=0,sample=0,frames=0,tierIndex=base.detail,multiplier=1,stable=0,prev=0
 let refresh=0,intervals=0,fast=1000,display=120
 const ceiling=()=>device.thermal>=4||device.lowMemory?0:device.thermal>=3||device.batterySaver?1:device.thermal>=2?2:5
 const target=()=>Math.min(base.detail===0?30:cadence,display,device.batterySaver||device.thermal>=3?30:device.thermal>=2?45:120)
 const syncTier=()=>{tierIndex=Math.min(tierIndex,base.detail,ceiling())}
 syncTier()
 return {
  base,shadows:pref.shadows!==false,reflections:pref.reflections!==false,texture:pref.texture!==false,
  get current(){return levels[tierIndex]},
  get factor(){return multiplier},
  get limit(){return target()},
  get economical(){return tierIndex<2||device.batterySaver},
  ratio(w,h,dpr=1){
   const q=presets[tierIndex]
   return Math.max(.25, Math.min(dpr,q.ratio,Math.sqrt(q.pixels/(w*h)))*multiplier*scale)
  },
  ready(now){
   // Estimate display refresh from rAF callbacks before applying the cap.
   if(refresh&&now-refresh>3&&now-refresh<40){
    fast=Math.min(fast,now-refresh)
    if(++intervals===48){
     display=Math.min(120,Math.max(30,Math.round(1000/fast/5)*5))
     intervals=0;fast=1000
    }
   }
   refresh=now
   if(now+.8<deadline)return false
   const step=1000/target()
   deadline=deadline&&now-deadline<step?deadline+step:now+step
   return true
  },
  reset(){sample=frames=deadline=last=refresh=prev=intervals=0;stable=0;fast=1000},
  observe(now){
   const previous=tierIndex,scale=multiplier
   syncTier()
   if(!sample||now-last>800){last=sample=now;frames=0}
   else {
    last=now;frames++
    const elapsed=now-sample
    // Lower quality promptly. Require several good windows before raising it.
    const slow=elapsed>=460&&frames>=3&&frames*1000/elapsed<target()*.56
    if(slow||elapsed>=1200&&frames>=5){
     const ratio=frames*1000/elapsed/target()
     prev=frames*1000/elapsed
     frames=0;sample=now
     if(pref.adaptive!==false){
      if(ratio<.82){
        stable=0
        if(slow&&(tierIndex>0||multiplier>.7)){
          tierIndex=Math.max(0,tierIndex-1)
          multiplier=Math.min(multiplier,.7)
        }else if(multiplier>.71)multiplier=Math.max(.7,multiplier-.15)
        else if(tierIndex>0)tierIndex--
        else {
          // With detail exhausted, pace a sustainable 30 Hz presentation.
          // Input, network updates and simulation time stay independent.
          multiplier=.62
          cadence=30
        }
      }else if(ratio>.95){
        if(++stable>=4){
         stable=0
         if(multiplier<1)multiplier=Math.min(1,Math.round((multiplier+.075)*1000)/1000)
         else if(cadence<select)cadence=select
         else if(tierIndex<Math.min(ceiling(),base.detail))tierIndex++
        }
      }else stable=0
     }else tierIndex=Math.min(base.detail,ceiling())
    }
   }
   return previous!==tierIndex||scale!==multiplier
  },
  get observed(){return Math.round(prev)}
 }
}

// Optional on-device frame timing. Keep one summary in RAM, with no frame
// history, account data, coordinates, storage writes or network requests.
export let lastPerformance
export function clearPerformance(){lastPerformance=undefined}

export function frameMeter(){
 const histogram=new Uint32Array(1002)
 let last,frames=0,total=0
 function suspend(){last=undefined}
 function sample(now){
   if(last!==undefined&&now>last){
     const ms=now-last
     histogram[Math.min(1001,Math.round(ms))]++
     total+=ms
     frames++
   }
   last=now
 }
 function finish(canvas,quality){
   if(!frames)return
   let p95=0,remaining=Math.ceil(frames*.95)
   while(remaining>histogram[p95])remaining-=histogram[p95++]
   lastPerformance={
     frames,seconds:Math.round(total/100)/10,
     fps:Math.round(frames*10000/total)/10,p95,
     preset:quality.current.name,width:canvas.width,height:canvas.height
   }
 }
 return {sample,suspend,finish}
}
