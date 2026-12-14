import {Capacitor,registerPlugin} from '@capacitor/core'
import {App} from '@capacitor/app'
import {Network} from '@capacitor/network'
import {ScreenOrientation} from '@capacitor/screen-orientation'
import {StatusBar} from '@capacitor/status-bar'
import {Haptics,ImpactStyle} from '@capacitor/haptics'
import {SplashScreen} from '@capacitor/splash-screen'
import {PushNotifications} from '@capacitor/push-notifications'

export const exitGame=()=>App.exitApp().catch(()=>{})
export const platform=Capacitor.getPlatform()
export const native=Capacitor.isNativePlatform()
export const vault=registerPlugin('VoltMobile')
export const device={thermal:0,lowMemory:false,batterySaver:false,pushConfigured:false}
const link=import.meta.env.VITE_GAME_SERVER||'https://bratatat-volt-cat.xgk4cqwc72.chatgpt.site'
const playtest=(()=>{
 try{
  const u=new URL(link)
  if(u.protocol==='https:'&&!u.username&&!u.password&&!['localhost','127.0.0.1','[::1]'].includes(u.hostname))return u.origin
 }catch{}
 return ''
})()
// Only operator-supplied HTTPS origins can receive session data. Never use
// an invite, query parameter or arbitrary saved URL as a network destination.
function regions(){
 let config
 try{config=JSON.parse(import.meta.env.VITE_GAME_REGIONS||'{}')}catch{return []}
 return Object.entries(config||{}).flatMap(([name,value])=>{
  try{
    const url=new URL(value)
    return /^[a-zA-Z0-9 -]{1,28}$/.test(name)&&url.protocol==='https:'&&!url.username&&!url.password?[{name,origin:url.origin}]:[]
  }catch{return []}
 })
}
export const servers=regions()
const saved=()=>{try{return localStorage.getItem('bratatat-region')}catch{return ''}}
export let publicOrigin=native||location.protocol==='file:'?servers.find(r=>r.name===saved())?.origin||playtest:location.origin
export function selectServer(name){
 const entry=servers.find(r=>r.name===name)
 if(!entry)return
 if(!native){location.assign(entry.origin);return}
 publicOrigin=entry.origin
 try{localStorage.setItem('bratatat-region',name)}catch{}
}
export function endpoint(path){
 if(!publicOrigin)throw new Error('Set a secure game server for this build.')
 return new URL(path,publicOrigin).href
}
export function websocketURL(){
 const url=new URL(endpoint('/arena'))
 url.protocol=url.protocol==='https:'?'wss:':'ws:'
 return url.href
}

const ignore=()=>{}
let deviceTimer,active=false,awake,muted=false
let onFocus=ignore
async function measure(){
 if(document.hidden)return
 try{
  if(native)Object.assign(device,await vault.deviceState())
  if(active)deviceTimer=setTimeout(measure,15000)
 }catch{}
}
async function keepAwake(){
 if(native||document.hidden||!active||awake)return
 try{
  awake=await navigator.wakeLock?.request('screen')
  awake?.addEventListener('release',()=>{awake=null},{once:true})
 }catch{}
}
export function setPlaying(value,sound=true){
 active=value;muted=!sound
 clearTimeout(deviceTimer)
 if(native)vault.gameMode({active,audio:sound}).catch(ignore)
 if(active){keepAwake();measure()}
 else{
  awake?.release().catch(ignore)
  onFocus(true)
 }
}
export async function allowLan(){
 if(!native)return true
 return vault.requestLan().then(r=>r.granted).catch(()=>false)
}
let lastBuzz=-Infinity
export function haptic(duration=15){
 const now=performance.now()
 if(now-lastBuzz<54||device.thermal>=4)return
 lastBuzz=now
 if(native){
  Haptics.impact({style:duration>55?ImpactStyle.Heavy:duration>24?ImpactStyle.Medium:ImpactStyle.Light}).catch(ignore)
 }else navigator.vibrate?.(duration)
}

async function immersive(){
 if(!native)return
 await Promise.allSettled([ScreenOrientation.lock({orientation:'landscape'}),StatusBar.hide()])
}
export function platformEvents({background,foreground,back,audio,network}){
 let hidden=false,focused=true
 function change(v){
  if(hidden===v)return
  hidden=v
  audio(hidden||!focused)
  if(v){
   clearTimeout(deviceTimer)
   background()
  }else{
   immersive()
   keepAwake()
   if(active){
    if(native)vault.gameMode({active,audio:!muted}).catch(ignore)
    clearTimeout(deviceTimer)
    measure()
   }
   foreground()
  }
 }
 onFocus=allowed=>{
  focused=allowed
  audio(hidden||!focused)
  if(!allowed)background()
 }
 document.addEventListener('visibilitychange',()=>change(document.hidden))
 window.addEventListener('offline',()=>network(false))
 window.addEventListener('online',()=>network(true))
 if(native){
  App.addListener('appStateChange',({isActive})=>change(!isActive)).catch(ignore)
  if(platform==='android')App.addListener('backButton',back).catch(ignore)
  Network.addListener('networkStatusChange',s=>network(s.connected)).catch(ignore)
  vault.addListener('audioFocus',({allowed})=>onFocus(allowed)).catch(ignore)
  measure()
  immersive()
  requestAnimationFrame(()=>SplashScreen.hide({fadeOutDuration:180}).catch(ignore))
 }else if(navigator.getBattery){
  navigator.getBattery().then(battery=>{
    const refresh=()=>{device.batterySaver=!battery.charging&&battery.level<.16}
    refresh()
    battery.addEventListener('chargingchange',refresh)
    battery.addEventListener('levelchange',refresh)
  }).catch(ignore)
 }
}

// A prompt is only reached through an explicit user action on a configured build.
export async function requestNotifications(optedIn,storeToken){
 if(!native||!device.pushConfigured)throw new Error('This build has no notification service.')
 if(!optedIn){
   await storeToken(null)
   await PushNotifications.unregister()
   return
 }
 let permission=await PushNotifications.checkPermissions()
 if(permission.receive==='prompt'||permission.receive==='prompt-with-rationale'){
   permission=await PushNotifications.requestPermissions()
 }
 if(permission.receive!=='granted')throw new Error('Notifications are off in device settings.')
 let success,error,timeout
 try{
   const result=await new Promise((resolve,reject)=>{
    timeout=setTimeout(()=>reject(new Error('Registration timed out.')),15000)
    success=PushNotifications.addListener('registration',({value})=>resolve(value))
    error=PushNotifications.addListener('registrationError',()=>reject(new Error('Registration failed.')))
    Promise.all([success,error]).then(()=>PushNotifications.register()).catch(reject)
   })
   await storeToken(result)
 }finally{
   clearTimeout(timeout)
   if(success)await success.then(h=>h.remove()).catch(ignore)
   if(error)await error.then(h=>h.remove()).catch(ignore)
 }
}
