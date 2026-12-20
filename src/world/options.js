import {CloudFog,Wind,CloudDrizzle,CloudLightning,CloudSun,Sun,Cloud,Sunset,Sunrise,MoonStar,CloudRain,Clock3,MapPinned,Shuffle} from 'lucide'
import {climates} from '../rendering/weather.js'
import {minSeconds,maxSeconds} from '../rendering/forecast.js'
import {stages} from '../missions/scenario.js'

const defaults={weather:'auto',density:2,stage:'auto'}
const types=['Off','Light','Normal','Busy']
const lightIcons={auto:Shuffle,map:MapPinned,dawn:Sunrise,day:Sun,partly:CloudSun,cloudy:Cloud,golden:Sunrise,sunset:Sunset,blue:MoonStar,night:MoonStar,mist:CloudFog,gale:Wind,drizzle:CloudDrizzle,downpour:CloudRain,rain:CloudRain,storm:CloudLightning,cycle:Clock3}
// Older saves wrote "local" even when the player never opened this menu.
export const weatherPreference=value=>typeof value==='string'&&Object.hasOwn(lightIcons,value)?value:defaults.weather
const labels={auto:'Auto',map:'Map default',cycle:'Day cycle',day:'Daylight',cloudy:'Cloudy'}
export const weatherLabel=key=>labels[key]||climates[key].name
export function worldOptions({pop,state,icon,save,dialog,close,cue,round}){
 const selected={...defaults,...state}
 const active=round?.zone()
 const keys=Object.keys(lightIcons)
 const weather=keys.map(k=>[k,k==='auto'?`Auto <small>Shuffles every ${minSeconds}–${maxSeconds}s</small>`:weatherLabel(k)])
 const list=(name,rows)=>`<div class="sky-options" data-setting="${name}">${rows.map(([k,label])=>
   `<button value="${k}" aria-pressed="${selected[name]===k}">${name==='weather'?icon(lightIcons[k],20):''}${label}</button>`).join('')}</div>`
 const traffic=active&&!active.urban||round?.boss
 const scene=active&&!active.urban
 pop('environment','City & weather',`<section class="city-settings">
 <section><h3>Weather & lighting</h3>${list('weather',weather)}</section>
 ${scene?'':`<section><h3>City state</h3>${list('stage',[['auto','By mission'],...Object.entries(stages)])}</section>`}
 ${traffic?'':`<section><h3>Traffic density</h3>${list('density',types.map((label,i)=>[i,label]))}</section>`}
 <footer><small>${round?.boss?'City traffic stops for Titan encounters.':round?'Changes apply on resume.':'Traffic and city state apply to offline city districts.'}</small>
 <button class="primary" id="apply-city">${round?'Apply & resume':'Save'}</button></footer></section>`)
 dialog.querySelectorAll('[data-setting]').forEach(group=>{
   const key=group.dataset.setting
   for(const b of group.children)b.onclick=()=>{
      selected[key]=key==='density'?Number(b.value):b.value
      for(const el of group.children)el.setAttribute('aria-pressed',el===b)
      cue('tap')
   }
 })
 dialog.querySelector('#apply-city').onclick=()=>{
  for(const key of Object.keys(defaults))state[key]=selected[key]
  save();round?.climate();close();cue('tap')
 }
}
