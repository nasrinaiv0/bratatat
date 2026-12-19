import QRCode from 'qrcode'
import {QrCode,ScanLine,Radio,Copy,UsersRound,Check,Camera,Layers,Scan} from 'lucide'
import {cameraInvite} from './invite.js'
import {playlists,modeSize} from './modes.js'

export const notice='Stay still in a clear, approved area away from roads, water and bystanders. Video stays local. The server checks your location during play and discards each reading.'
const description=mode=>modeSize(mode)+' players · '+mode.seconds+'s · '+mode.summary
export function choice(icon,selected='free',floor=false){
 const mode=playlists[selected]
 return `<section class="cam-menu">
  <div class="cam-format">
   <label>${icon(Layers,17)}<select aria-label="Camera match mode" id="camera-mode">${Object.entries(playlists).map(([id,m])=>
    `<option value="${id}" ${id===selected?'selected':''}>${m.name}</option>`).join('')}</select></label>
   <label class="align-option" ${selected==='classic'?'hidden':''}><input type="checkbox" id="camera-floor" ${floor?'checked':''}>${icon(Scan,18)} Shared floor <small>Private</small></label>
  </div>
  <p class="cam-description">${description(mode)}</p>
  <div class="cam-options">
   <button data-a="camera:create">${icon(QrCode,28)}<strong>Create room</strong><small>Show your invite QR</small></button>
   <button data-a="camera:scan">${icon(ScanLine,28)}<strong>Scan QR</strong><small>Join a private room</small></button>
   <button data-a="camera:public">${icon(Radio,28)}<strong>Public room</strong><small>Play nearby</small></button>
  </div>
  <div class="cam-alternates"><button data-a="camera:code">Enter room code</button><span>·</span><button data-a="tag-duel">Play a tag duel</button></div>
 </section>`
}
export function bindFormat(root,select){
 const mode=root.querySelector('#camera-mode'),floor=root.querySelector('#camera-floor')
 function change(){
   const id=mode.value,spec=playlists[id]
   if(id==='classic')floor.checked=false
   floor.closest('label').hidden=id==='classic'
   root.querySelector('.cam-description').textContent=floor.checked?
    modeSize(spec)+' players · Use two shared floor marks 1 m apart. Public rooms use virtual stations.':description(spec)
   select(id,floor.checked)
 }
 mode.onchange=floor.onchange=change
 change()
}
export function codeForm(room=''){
 return `<section class="network-form cam-menu">
 <p>${room?'Invite received. Join this private lobby to see who’s playing.':'Enter the five characters shown under the host’s QR code.'}</p>
 <div class="join-line"><input id="camera-code" aria-label="Camera room code" autocomplete="off" autocapitalize="characters" maxlength="5" placeholder="CODE" value="${room}"><button class="primary" data-a="camera:join">Join room</button></div>
 <p>You decide when to enable the camera and location.</p>
 <button class="secondary wide" data-a="party-menu">Back to Camera Party</button></section>`
}
export function lobbyView(icon,data,busy,venues,platform='web'){
 const {quick,owner,roster,seat,capacity,room,autoStart,venueReady,floor}=data
 const me=roster.find(m=>m.id===seat),mode=playlists[data.playlist]||playlists.classic
 const count=roster.length
 const full=count>=mode.min&&(!mode.teams||count%2===0)
 const canStart=full&&roster.every(m=>m.ready)
 const timer=autoStart==null?'Waiting for pilots':'Starting in '+Math.ceil(autoStart/1000)+'s'
 const invite=quick?`<div class="cam-signal">${icon(Radio,48)}<strong>${timer}</strong><small>Nearby matchmaking</small></div>`:
  `<div class="cam-invite"><canvas aria-label="Camera Party room QR code"></canvas>
  <button class="copy-code" data-a="invite"><strong>${room}</strong>${icon(Copy,16)} Copy link</button></div>`
 const play=floor?'Keep both marks fixed. Turn to aim. Look down for supplies.':data.playlist==='classic'?'Turn or swipe to aim at virtual rings.':'Face the center. Turn or swipe to aim. Look down for supplies.'
 let status='',action=''
 if(!venues)status='This server needs an approved venue before play can start.'
 else if(quick)status=play
 else if(!me.ready){
  if(busy)status='Checking camera and location…'
  else if(!owner&&!venueReady)status='Waiting for the host to confirm the venue.'
  else{
   status=notice
   if(floor&&platform==='android')status+='<br><span class="ar-disclosure">Shared floor on supported devices uses Google Play Services for AR (ARCore), provided by Google LLC and governed by the <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Google Privacy Policy</a>.</span>'
   action='<button class="primary wide" data-a="camera:ready">'+icon(Camera,18)+(floor?' Agree & align floor':' Agree & ready up')+'</button>'
  }
 }else{
  status=!full?count<mode.min?'Invite '+(mode.min-count)+' more to start.':'Invite one more pilot for even teams.':!canStart?'Waiting for everyone to get ready.':owner?play:'Ready. Waiting for the host to start.'
  if(owner)action='<button class="primary wide" data-a="begin" '+(canStart?'':'disabled')+'>Start match</button>'
 }
 return `<section class="cam-lobby ${count>6?'large-room':''}">${invite}
   <div class="cam-seats"><strong>${icon(UsersRound,18)} ${mode.name} · ${count}/${capacity}</strong>
    <div class="cam-roster">${roster.map(m=>`<span class="${m.ready?'is-ready':''} ${mode.teams?'crew-'+m.team:''}">${m.ready?icon(Check,14):''}<b>${m.name}</b>${m.id===seat?' (you)':''}</span>`).join('')}</div>
    <p role="status">${status}</p>${action}
   </div>
 </section>`
}
export async function drawInvite(canvas,origin,room){
 await QRCode.toCanvas(canvas,cameraInvite(origin,room),{width:512,margin:4,errorCorrectionLevel:'M'})
 canvas.style.removeProperty('width');canvas.style.removeProperty('height')
}
export function publicQueue(selected){
 const spec=playlists[selected]
 return `<section class="cam-menu">
  <p><strong>${spec.name} · ${modeSize(spec)} players</strong><br>${spec.summary}</p>
  <p>Nearby players share virtual stations. The round starts when full or 10 seconds after the minimum group is ready.</p>
  <p>${notice}</p><button class="primary wide" data-a="camera:quick">Agree & join public room</button>
  <button class="secondary wide" data-a="party-menu">Back</button></section>`
}
