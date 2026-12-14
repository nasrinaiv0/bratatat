import QRCode from 'qrcode'
import {QrCode,ScanLine,Radio,Copy,UsersRound,Check,Camera} from 'lucide'
import {cameraInvite} from './invite.js'
import './party.css'

export const notice='Play stationary in a clear, approved area. Video stays on your phone. The server checks your location while you play and discards each fix.'
export function choice(icon){
 return `<section class="cam-menu">
  <p>2–6 players · 90 seconds · Live rear camera</p>
  <div class="cam-options">
   <button data-a="camera:create">${icon(QrCode,28)}<strong>Create room</strong><small>Show your invite QR</small></button>
   <button data-a="camera:scan">${icon(ScanLine,28)}<strong>Scan QR</strong><small>Join a private room</small></button>
   <button data-a="camera:public">${icon(Radio,28)}<strong>Public room</strong><small>Play nearby</small></button>
  </div>
  <div class="cam-alternates"><button data-a="camera:code">Enter room code</button><span>·</span><button data-a="tag-duel">Play a tag duel</button></div>
 </section>`
}
export function codeForm(room=''){
 return `<section class="network-form cam-menu">
 <p>${room?'Invite received. Join this private lobby to see who’s playing.':'Enter the five characters shown under the host’s QR code.'}</p>
 <div class="join-line"><input id="camera-code" aria-label="Camera room code" autocomplete="off" autocapitalize="characters" maxlength="5" placeholder="CODE" value="${room}"><button class="primary" data-a="camera:join">Join room</button></div>
 <p>You decide when to enable the camera and location.</p>
 <button class="secondary wide" data-a="party-menu">Back to Camera Party</button></section>`
}
export function lobbyView(icon,data,busy,venues){
 const {quick,owner,roster,seat,capacity,room,autoStart,venueReady}=data
 const me=roster.find(m=>m.id===seat)
 const count=roster.length
 const canStart=count>=2&&roster.every(m=>m.ready)
 const timer=autoStart==null?'Waiting for another player':'Starting in '+Math.ceil(autoStart/1000)+'s'
 const invite=quick?`<div class="cam-signal">${icon(Radio,48)}<strong>${timer}</strong><small>Nearby matchmaking</small></div>`:
  `<div class="cam-invite"><canvas aria-label="Camera Party room QR code"></canvas>
  <button class="copy-code" data-a="invite"><strong>${room}</strong>${icon(Copy,16)} Copy link</button></div>`
 let status='',action=''
 if(!venues)status='This server needs an approved venue before play can start.'
 else if(quick)status='You’re ready. Turn your phone or swipe to aim at other players’ rings.'
 else if(!me.ready){
  if(busy)status='Checking camera and location…'
  else if(!owner&&!venueReady)status='Waiting for the host to confirm the venue.'
  else{
   status=notice
   action='<button class="primary wide" data-a="camera:ready">'+icon(Camera,18)+' Agree & ready up</button>'
  }
 }else{
  status=count<2?'Show your QR code or share the link with friends.':!canStart?'Waiting for everyone to get ready.':owner?'Turn or swipe to aim at the other rings.':'Ready. Waiting for the host to start.'
  if(owner)action='<button class="primary wide" data-a="begin" '+(canStart?'':'disabled')+'>Start match</button>'
 }
 return `<section class="cam-lobby">${invite}
   <div class="cam-seats"><strong>${icon(UsersRound,18)} Players · ${count}/${capacity}</strong>
    <div class="cam-roster">${roster.map(m=>`<span class="${m.ready?'is-ready':''}">${m.ready?icon(Check,14):''}<b>${m.name}</b>${m.id===seat?' (you)':''}</span>`).join('')}</div>
    <p role="status">${status}</p>${action}
   </div>
 </section>`
}
export async function drawInvite(canvas,origin,room){
 await QRCode.toCanvas(canvas,cameraInvite(origin,room),{width:512,margin:4,errorCorrectionLevel:'M'})
 // Keep the backing pixels while letting the lobby size the visible square.
 canvas.style.removeProperty('width');canvas.style.removeProperty('height')
}
