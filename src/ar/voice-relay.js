// Separate socket. Never log audio frames or expose network addresses to peers.
export function relay(store,report){
 const peers=new Set()
 function current(peer){
  const seat=store.voiceSeat(peer.room,peer.key)
  return seat&&peer.team===seat.team&&peer.id===seat.id
 }
 function attach(socket,body){
  const {key,room}=body
  const seat=store.voiceSeat(room,key)
  if(!seat)return socket.close(1008)
  for(const peer of peers)if(peer.key===key&&peer.room===room)peer.socket.close(1000)
  const self={...seat,room,key,socket,next:0,count:0}
  peers.add(self)
  socket.once('close',()=>peers.delete(self))
  socket.send(JSON.stringify({connected:true}))
  return (raw,binary)=>{
   const now=Date.now()
   if(now>=self.next){self.next=now+1000;self.count=0}
   if(++self.count>68||!current(self))return socket.close(1008)
   if(binary){
    if(raw.length!==320)return socket.close(1008)
    const frame=Buffer.concat([Buffer.from([self.id]),raw])
    for(const peer of peers){
     if(peer.room!==room||peer.id===self.id||peer.team!==self.team||peer.socket.readyState!==1||
        peer.socket.bufferedAmount>1800||!current(peer)||store.blocked(room,self.id,peer.id))continue
     peer.socket.send(frame,{binary:true,compress:false})
    }
   }else{
    const {op,to}=JSON.parse(raw)
    if(!['block','report'].includes(op)||!Number.isInteger(to)||to===self.id)return
    if(!store.block(room,self.id,to,op==='report'))return
    if(op==='report')report({at:now,room,from:self.id,to})
    socket.send(JSON.stringify({op,to}))
   }
  }
 }
 return {attach}
}
