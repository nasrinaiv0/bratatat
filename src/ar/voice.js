import {websocketURL} from '../../native.js'

// Downmix at the audio clock, packetize into 20 ms of 16 kHz speech.
// The audio worklet never receives video, game audio or the remote mix.
const processor=`
class Speech extends AudioWorkletProcessor {
 constructor(){super();this.frame=new Int8Array(320);this.i=this.phase=this.sum=this.n=0}
 process(inputs){
  const channel=inputs[0][0]
  if(!channel)return true
  for(const x of channel){
   this.sum+=x;this.n++;this.phase+=16000
   if(this.phase>=sampleRate){
    this.phase-=sampleRate
    const v=Math.min(1,Math.max(-1,this.sum/this.n))
    this.frame[this.i++]=Math.sign(v)*Math.round(Math.sqrt(Math.abs(v))*127)
    this.sum=this.n=0
    if(this.i===320){this.port.postMessage(this.frame);this.i=0}
   }
  }
  return true
 }
}
registerProcessor('voice',Speech)`

export function voicePanel(root,info,auth){
 const team=info.game.players[info.seat].team
 const allies=info.roster.filter(m=>m.id!==info.seat&&info.game.players[m.id].team===team)
 if(!auth||!allies.length)return
 const box=document.createElement('aside')
 box.className='voice'
 const menu=document.createElement('section')
 menu.hidden=true
 root.append(box)
 const button=(parent,name,click)=>{
  const b=document.createElement('button')
  // Keep release-to-confirm for voice, block and report. Secondary
  // contacts have no synthetic click while another finger is walking.
  b.textContent=name
  b.onpointerup=e=>{
   if(e.pointerType!=='touch'||e.isPrimary||b.disabled)return
   const target=document.elementFromPoint(e.clientX,e.clientY)
   if(b.contains(target))b.click()
  }
  b.onclick=click
  parent.append(b)
  return b
 }
 const toggle=button(box,'Team audio',()=>{menu.hidden=!menu.hidden})
 box.append(menu)
 const status=document.createElement('span')
 status.textContent='Off • Joining shares audio with teammates.'
 menu.append(status)
 const muted=new Set(),times=new Map(),rows=new Map()
 let context,stream,worklet,ws,attempt=0
 function stop(message='Off'){
   attempt++
   if(ws){ws.onclose=ws.onmessage=null;ws.close();ws=null}
   worklet?.disconnect();worklet=null
   stream?.getTracks().forEach(t=>t.stop());stream=null
   context?.close().catch(()=>{});context=null
   times.clear()
   toggle.textContent='Team audio'
   status.textContent=message
   mic.hidden=true;join.textContent='Join voice'
 }
 function receive(e){
   if(typeof e.data==='string'){
     const msg=JSON.parse(e.data)
     if(msg.connected){status.textContent='Team channel';mic.hidden=false}
     if(msg.op==='block'||msg.op==='report'){
       muted.add(msg.to)
       const row=rows.get(msg.to)
       row.mute.disabled=row.block.disabled=true
       row.block.textContent='Blocked'
       if(msg.op==='report'){row.report.disabled=true;row.report.textContent='Reported'}
     }
     return
   }
   const bytes=new Int8Array(e.data),id=bytes[0]
   if(muted.has(id)||!rows.has(id)||bytes.length!==321)return
   const time=context.currentTime
   let start=times.get(id)||0
   if(start>time+.16)return
   if(start<time)start=time+.04
   const buffer=context.createBuffer(1,320,16000),out=buffer.getChannelData(0)
   for(let i=0;i<320;i++){const v=bytes[i+1]/127;out[i]=v*Math.abs(v)*.42}
   const source=context.createBufferSource()
   source.buffer=buffer;source.connect(context.destination);source.start(start)
   times.set(id,start+.02)
 }
 async function start(){
   if(context)return stop()
   const token=++attempt
   try{
    context=new AudioContext()
    join.textContent='Leave voice'
    status.textContent='Connecting…'
    const audio=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,channelCount:1},video:false})
    if(token!==attempt){audio.getTracks().forEach(t=>t.stop());return}
    stream=audio
    const track=stream.getAudioTracks()[0]
    track.enabled=false;track.onended=()=>stop('Microphone unavailable')
    const blob=URL.createObjectURL(new Blob([processor],{type:'text/javascript'}))
    try{await context.audioWorklet.addModule(blob)}finally{URL.revokeObjectURL(blob)}
    if(token!==attempt)return
    worklet=new AudioWorkletNode(context,'voice')
    context.createMediaStreamSource(stream).connect(worklet).connect(context.destination)
    worklet.port.onmessage=({data})=>{
      if(track.enabled&&ws?.readyState===1&&ws.bufferedAmount<1200&&!document.hidden)ws.send(data)
    }
    mic.textContent='Unmute'
    ws=new WebSocket(websocketURL());ws.binaryType='arraybuffer'
    ws.onopen=()=>ws?.send(JSON.stringify({...auth,room:info.room,op:'voice'}))
    ws.onmessage=receive;ws.onclose=()=>stop('Voice disconnected')
   }catch{if(token===attempt)stop('Voice unavailable. Check microphone access.')}
 }
 const join=button(menu,'Join voice',start)
 const mic=button(menu,'Unmute',()=>{
   const track=stream.getAudioTracks()[0]
   track.enabled=!track.enabled
   mic.textContent=track.enabled?'Mute mic':'Unmute'
   toggle.textContent=track.enabled?'Mic live':'Mic muted'
 })
 mic.hidden=true
 for(const m of allies){
  const row=document.createElement('div')
  menu.append(row);row.textContent=m.name
  const mute=button(row,'Mute',()=>{
    if(muted.has(m.id))muted.delete(m.id);else muted.add(m.id)
    mute.textContent=muted.has(m.id)?'Unmute':'Mute'
  })
  const send=op=>{
   if(ws?.readyState!==1){status.textContent='Join the channel first';return}
   ws.send(JSON.stringify({op,to:m.id}))
  }
  rows.set(m.id,{mute,block:button(row,'Block',()=>send('block')),report:button(row,'Report',()=>send('report'))})
 }
 const hide=()=>{if(document.hidden)stop()}
 document.addEventListener('visibilitychange',hide)
 return {stop,destroy(){document.removeEventListener('visibilitychange',hide);stop();box.remove()}}
}
