import {registerPlugin} from '@capacitor/core'
import {native} from '../../native.js'
import {goodFix,plausible} from './zones.js'

const plugin=registerPlugin('VenueLocation')
let nextSession=0
const unavailable='Enable precise location to check the approved venue.'
const unsafe='Location could not be verified. Stay stationary in the approved area.'
export const canLocate=()=>native||!!navigator.geolocation

// A match opens exactly one provider. The only retained measurement is
// the current one. It is discarded on failure, leave and cancellation.
export function watchVenue(update,failure,driver=native?plugin:null){
 const session=++nextSession
 let stopped=false,previous,listener,watch,refresh,limit,permission,epoch=0
 function stop(){
   if(stopped)return
   stopped=true;epoch++
   clearTimeout(refresh);clearTimeout(limit)
   if(watch!=null)navigator.geolocation.clearWatch(watch)
   if(permission)permission.onchange=null
   previous=null
   if(driver){
     listener?.remove()
     driver.stop({session}).catch(()=>{})
   }
 }
 function fail(reason){
   if(stopped)return
   stop();failure(reason)
 }
 function accept(fix){
   if(stopped)return
   const now=Date.now()
   if(fix.mocked||fix.speed!=null&&(!Number.isFinite(fix.speed)||fix.speed<0||fix.speed>2.2))return fail(unsafe)
   if(!goodFix(fix,now)){
     if(previous)fail('Location accuracy lost.')
     return
   }
   if(!plausible(previous,fix))return fail(unsafe)
   previous=fix
   clearTimeout(limit)
   limit=setTimeout(()=>fail('Location expired.'),Math.min(15000,15000+fix.at-now))
   update(fix)
 }
 async function subscribe(){
   listener=await driver.addListener('venueFix',data=>{
    if(data.session!==session||stopped)return
    if(data.error)return fail(data.error==='mocked'?unsafe:unavailable)
    const {lat,lon,at,accuracy,speed}=data
    accept({lat,lon,at,accuracy,speed})
   })
   if(stopped)return listener.remove()
   await driver.start({session})
   if(stopped)await driver.stop({session})
 }
 function locate(){
   if(stopped)return
   const id=++epoch
   if(watch!=null)navigator.geolocation.clearWatch(watch)
   try{
    watch=navigator.geolocation.watchPosition(({coords:c,timestamp})=>{
      if(stopped||epoch!==id)return
      // Some web providers emit no events while stationary. Request a
      // fresh fix well before expiry, even if no change has been reported.
      clearTimeout(refresh);refresh=setTimeout(locate,6000)
      accept({lat:c.latitude,lon:c.longitude,accuracy:c.accuracy,at:timestamp,speed:c.speed,mocked:c.mocked})
    },()=>{if(id===epoch)fail(unavailable)},{enableHighAccuracy:true,maximumAge:0,timeout:12000})
   }catch{fail(unavailable)}
 }
 limit=setTimeout(()=>fail('Location timed out. Check precise location permission.'),35000)
 if(driver)subscribe().catch(()=>fail(unavailable))
 else{
   navigator.permissions?.query({name:'geolocation'}).then(status=>{
     if(stopped)return
     permission=status
     permission.onchange=()=>{if(status.state==='denied')fail('Location permission revoked.')}
   }).catch(()=>{})
   queueMicrotask(locate)
 }
 return stop
}
