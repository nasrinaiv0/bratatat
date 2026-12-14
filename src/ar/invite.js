// Accept only links issued for this game service. A scanned string can never
// select another region, initiate navigation or supply credentials.
export function cameraInvite(origin,room){
 if(!/^[A-Z2-9]{5}$/.test(room))throw Error('Invalid room code')
 return new URL('/#camera='+room,origin).href
}
export function invitationCode(raw,origin){
 if(typeof raw!=='string'||raw.length>512)return null
 const room=raw.match(/#camera=([A-Z2-9]{5})$/)?.[1]
 if(!room)return null
 try{return raw===cameraInvite(origin,room)?room:null}catch{return null}
}
