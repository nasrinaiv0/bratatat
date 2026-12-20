import {canLocate} from './src/ar/location.js'
import './styles.js'
import {openLobby} from './lobbies.js'
import {groups, mechs, roster} from './characters/roster.js'
import {openRoster, portrait, rememberCharacter, selectedCharacter} from './characters/picker.js'
import {showCharacter} from './characters/viewer.js'
import {roomSession,scanRoom} from './src/ar/camera.js'
import {cameraInvite,invitationCode} from './src/ar/invite.js'
import {playlists} from './src/ar/modes.js'
import {alignmentView,showAlignment} from './src/ar/tracking.js'
import {choice,codeForm,lobbyView,drawInvite,bindFormat,publicQueue} from './src/ar/party-ui.js'
import {session} from './src/ar/session.js'
import {weatherLabel,weatherPreference,worldOptions} from './src/world/options.js'
import {shopPanel} from './src/shops/terminal.js'
import {workbench} from './armory.js'
import {graphicsPanel,controlsPanel} from './preferences.js'
import {servers,selectServer,endpoint,native,platform,exitGame,platformEvents,setPlaying,publicOrigin,device} from './native.js'
import {sign,modeSign,locationSign} from './emblems.js'
import {lookOf,cast,pilotStats,focusOf,dyes,extras,aircraft,outfits} from './pilots.js'
import {motors} from './vehicles.js'
import {districtId,districts} from './districts.js'
import { makeAudio } from './audio.js'
import { asset } from './assets.js'
import {
  createElement,
  Gamepad2,Wind,CloudSun,MapPinned,Heart,UserRound,ScanFace,Bot,
  Boxes,
  Trophy,
  Settings,
  Volume2,
  VolumeX,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Play,
  Star,
  LayoutGrid,
  X,
  Check, CirclePlus,
  Swords,
  Camera,
  Drone, Vibrate, Joystick, SlidersHorizontal, UsersRound, Waves, Copy, ScanLine, Focus, Volume1, Rotate3d, Zap,
  Shield,
  Crosshair,
  Maximize,
  Minimize,
  Info,
  Diamond,
  Search,
  Radio,
  Flame,
  MapPin,
} from 'lucide'
import { crest, finish as colorFinish } from './finishes.js'
import {allowTilt} from './tilt.js'
import { spin } from './view3d.js'
import {encodeMods,stats,tierOf,speedOf,droneBay,roles} from './rules.js'
import {connect} from './network.js'
import { arena } from './arena.js'
const $ = (s) => document.querySelector(s),
  main = $('main'),
  dialog = $('dialog')
const icon = (shape, size = 22) => {
  let svg = createElement(shape)
  svg.setAttribute('width', size)
  svg.setAttribute('height', size)
  svg.setAttribute('stroke-width', 2.4)
  return svg.outerHTML
}
const progress=readSave()||{}
const firstCamera=matchMedia('(pointer: coarse)').matches&&!Object.keys(progress).length
const state = {
  graphics:'Auto',fps:60,adaptive:true,showFps:false,
  coins: 1250,
  rating: 1000,
  xp: 0,
  best: 0,
  wins: 0,
  owned: [0, 1, 2, 3, 4, 5, 6],
  gun: firstCamera?299:0,
  reserve: firstCamera?0:5,
  scene: 0,
  volume: 72,
  sound: true,
  motion: !matchMedia('(prefers-reduced-motion: reduce)').matches,
  density:2,stage:'auto',
  gyro:true,field:'palma',hero:0,operators:{},thirdPerson:false,sensitivity:100,
  mods:{},drone:0,ownedDrones:[0],edgeFire:true,electric:false,fieldLook:true,vibration:true,
  name:'Cat '+(1000+Math.floor(Math.random()*9000)),
  ...progress,
  weather:weatherPreference(progress.weather),
}
// New players and previous saves both receive all seven unpainted models.
for(let id=294;id<=300;id++)if(!state.owned.includes(id))state.owned.push(id)
if(!state.owned.includes(state.reserve)||state.gun%7===state.reserve%7)state.reserve=state.gun%7===5?0:5
function loadout(g){
 const mods=state.mods[g.base]||{}
 return {silencer:!!mods.silencer,laser:!!mods.laser,scope:!!mods.scope,electric:state.electric&&g.tier>0}
}
function readSave() {
  try {
    return JSON.parse(localStorage.getItem('bratatat') || '{}')
  } catch {
    return {}
  }
}
const save = () => {
  try {
    localStorage.setItem('bratatat', JSON.stringify(state))
  } catch {
    toast('Storage unavailable • Progress lasts this session')
  }
}
const { tone, cue, volume,interrupt,setSpace } = makeAudio(state)
const locations = [
  ['mayon', 'Mayon Volcano', 'Albay'],
  ['palawan', 'Big Lagoon', 'El Nido, Palawan'],
  ['bohol', 'Chocolate Hills', 'Bohol'],
  ['banaue', 'Batad Terraces', 'Banaue, Ifugao'],
  ['sky', 'Neon City', 'Rooftop'],
]
function field(){
 return districts[districtId(state.field)]
}
function chooseGroup(){
 if(field())return field().city==='bgc'?'bgc':'davao'
 return 'solo'
}
function minimap(city){
 const w=116,h=70,span=city.bridge?240:106
 const inside=pts=>pts.some((a,i)=>i%2===0&&Math.abs(a-city.x)<span&&Math.abs(pts[i+1]-city.z)<span)
 const path=pts=>pts.join(' ')
 const bridge=city.bridge
 const land=bridge?'#18758a':city.light==='night'?'#261e50':'#3c486d'
 const roads=bridge?'':city.roads.filter(([r,pts])=>r>2&&inside(pts)).map(([r,pts])=>`<polyline points="${path(pts)}" stroke-width="${r*.86}" />`).join('')
 const blocks=bridge?'':city.blocks.filter(([_,pts])=>inside(pts)).map(([_,pts])=>`<polygon points="${path(pts)}" />`).join('')
 const green=bridge?'':city.parks.filter(inside).map(pts=>`<polygon points="${path(pts)}"/>`).join('')
 return `<svg viewBox="0 0 ${w} ${h}" class="city-map" preserveAspectRatio="xMidYMid slice"><rect width="116" height="70" fill="${land}"/><g transform="translate(58 35) scale(${w/span} -${w/span}) translate(${-city.x} ${-city.z})"><g fill="#4bad94">${green}</g><g fill="none" stroke-linecap="round" stroke="#d4d2f48c">${roads}</g><g fill="#7c77ad" stroke="#afa4e6" stroke-width=".55">${blocks}</g>${bridge?`<polygon points="${path(bridge)}" stroke="#ffe09c" fill="#766c98" stroke-width="3"/><path d="M-147 -86 L147 86" stroke="#f8f6ce" stroke-width="1.5" stroke-dasharray="4 4"/>`:''}</g><circle cx="58" cy="35" r="5.5" fill="#afff395c"/><circle cx="58" cy="35" r="2.6" fill="#ccff67"/></svg>`
}
function locationPicker(group=chooseGroup()) {
 const city=group!=='solo'
 const tabs=[['davao','Davao City'],['bgc','BGC'],['solo','Landscapes']]
 const top=`<div class="switch-tabs">${tabs.map(([id,title])=>`<button class="${id===group?'selected':''}" data-a="group:${id}">${title}</button>`).join('')}</div>`
 const scenes=city?Object.values(districts).filter(d=>group==='davao'?d.city!=='bgc':d.city==='bgc').map(d=>`<button class="scene${d.urban?' expanded':''}" data-a="field:${d.id}" aria-pressed="${mode!==4&&state.field===d.id}">${minimap(d)}<div><strong>${d.area}</strong><small>${d.urban?'District • Stores & traffic':(d.bridge?'★ Favorite':d.label)+' • '+d.light}</small></div>${state.field===d.id?icon(Check):''}</button>`).join(''):locations.map(([file,name,region],i)=>`<button class="scene" data-a="scene:${i}" aria-pressed="${mode!==4&&!field()&&state.scene===i}"><img alt="" src="${asset(file)}"><div><strong>${name}</strong><small>${region}</small></div>${!field()&&state.scene===i?icon(Check):''}</button>`).join('')+`<button class="scene live" data-a="scene:5" aria-pressed="${mode===4}">${icon(Camera,30)}<div><strong>Camera Rush</strong><small>Turn your phone to aim</small></div></button>`
 pop('locations','Battlefields',top+`${city?`<button class="world-link wide" data-a="environment">${icon(CloudSun,19)} City & weather<em>${weatherLabel(state.weather)}</em>${icon(ChevronRight,15)}</button>`:''}<div class="scenes">${scenes}</div><p class="credit">${city?'Fictional city arenas and 3D districts • © OpenStreetMap contributors • ODbL 1.0':'Drone Rush & Practice • Live camera stays on this device.'}</p>`)
}

let toastTimer
function toast(message) {
  const out = $('output')
  ;(dialog.open ? dialog : document.body).append(out)
  $('output').textContent = message
  $('output').classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => $('output').classList.remove('show'), 3000)
}
const guns = [
  'Voltstrike',
  'Heartbyte',
  'Solar Flare',
  'Frostline',
  'Redshift',
  'Gold Rush',
  'Toxic Boom',
]
const categories = [
  'Assault Rifle',
  'SMG',
  'Assault Rifle',
  'Sniper',
  'Shotgun',
  'Pistol',
  'Heavy',
]
const skins = [
  '',
  'Sakura',
  'Cobalt',
  'Mirage',
  'Magma',
  'Opal',
  'Aurora',
  'Static',
  'Venom',
  'Cherry',
  'Blaze',
  'Arctic',
  'Breeze',
  'Nova',
  'Phantom',
  'Bubblegum',
  'Lunar',
  'Mint',
  'Peach',
  'Nebula',
  'Thunder',
  'Reef',
  'Ghost',
  'Eclipse',
  'Iris',
  'Lagoon',
  'Radiant',
  'Acid',
  'Inferno',
  'Ocean',
  'Galaxy',
  'Sunset',
  'Haze',
  'Plasma',
  'Sorbet',
  'Ember',
  'Jade',
  'Blush',
  'Comet',
  'Dusk',
  'Vortex',
  'Cosmic',
  'Standard',
]
const tiers = ['Common', 'Rare', 'Epic', 'Legendary', 'Mythic'],
  colors = ['#c1d0e6', '#59ccff', '#c391ff', '#ffbc45', '#ff658c']
const collection = Array.from({ length: skins.length * 7 }, (_, id) => {
  const base = id % 7,
    skin = Math.floor(id / 7),
    tier = tierOf(id)
  return {
    id,
    base,
    skin,
    name: guns[base],
    finish: skins[skin],
    type: categories[base],
    tier,
    color: colors[tier],
    price: [100, 200, 350, 550, 800][tier],
    ...colorFinish(base, skin),
    ...(tier===0?{filter:'grayscale(1) contrast(1.08)',povFilter:'grayscale(1)'}:{}),
  }
})
const weapon = (g, cls = '') =>
  `<span class="weapon ${cls} ${g.skin&&g.tier ? 'painted' : ''}" style="--art:url('${asset(g.base)}');--paint:${g.paint};--glow:hsl(${g.h} 100% 68%)">${crest(g)}<img draggable="false" style="filter:${g.filter}" src="${asset(g.base)}" alt="${g.finish} ${g.name}"></span>`
const tierTag = (g) =>
  `<span class="tier" style="--t:${g.color}">${icon(Diamond, 15)} ${tiers[g.tier]}</span>`
const ranks = [
  'Private',
  'Corporal',
  'Sergeant',
  'Lieutenant',
  'Captain',
  'Major',
  'Colonel',
  'General',
]
const rank = () => Math.min(7, Math.floor(state.xp / 500))
const starRow = () =>
  `<div class="stars">${Array.from({ length: 5 }, (_, i) => `<i class="${rank() === 7 || i < Math.floor((state.xp % 500) / 100) ? 'earned' : ''}">${icon(Star, 15)}</i>`).join('')}</div>`
function badge(n) {
  let c = [
    '#9abbef',
    '#6feec6',
    '#43c9ff',
    '#bda1ff',
    '#ff8cb4',
    '#fa964b',
    '#ffd970',
    '#fff0aa',
  ][n]
  return `<svg class="badge" viewBox="0 0 90 88" style="color:${c}" aria-hidden="true">
 <path fill="currentColor" d="M1 24l30 8v27L8 44l10 1L5 35l12 3zM89 24L59 32v27l23-15-10 1 13-10-12 3z"/>
 <path fill="#263268" stroke="currentColor" stroke-width="4" d="M45 5L74 17l-3 39-26 24-26-24-3-39Z"/>
 <path fill="#131b40" d="M45 8v68L22 54l-3-35Z"/>
 <path fill="currentColor" d="M45 14l4 9 10 1-8 7 2 10-8-5-8 5 2-10-8-7 10-1z"/>
 ${Array.from({ length: 1 + (n % 3) }, (_, i) => `<path transform="translate(0 ${-8 * i})" fill="currentColor" d="M25 46l20 11 20-11v8L45 68 25 54z"/>`).join('')}
 </svg>`
}
const coin = sign('coin',25)
let page = 'Play',
  mode = firstCamera?4:0,
  cat = 'All',
  quality = 'All',
  onlyOwned = false,
  query = '',
  match = null,
  round = null,
  modal = '',
  tracker=null,cameraStream = null,
  gyroAllowed=false,
  requestId = 0
let character = selectedCharacter()
const browseCharacters = new URLSearchParams(location.search).get('mode') === 'characters'
state.previewTab = !browseCharacters && ['gun', 'pilot'].includes(state.previewTab) ? state.previewTab : 'character'
const modes=['Drone Rush','Online Duel','Practice','Squad Battle','Camera Rush','Camera Party','Titan Hunt','Boss Raid','City Patrol']
const modeMeta=['Solo • Survival','1V1 • Ranked','Solo • Training','2v2 / 10v10','Solo • Camera','Rooms • 2–6','Titan Protocol','Co-op • Online','Solo • Explore']
const online=()=>[1,3,5,7].includes(mode)
let stopSpin=null,stopShop=null
function openShop(visit){
 if(!round||modal||online())return
 round.pause()
 stopShop=shopPanel({dialog,pop,close,state,save,toast,icon,coin,cue,modelBox,tierTag,loadout,collection},visit)
}
function stamp(zone,value){
 state.stamps??={}
 if(state.stamps[zone])return false
 state.stamps[zone]=true;state.coins+=value;save();return true
}
function stopPreview(){
 stopSpin?.()
 stopSpin=null
 document.querySelectorAll('.display.webgl').forEach(e=>e.classList.remove('webgl'))
}
function preview(g,root=main,pilot=null){
 stopPreview()
 const element=root.querySelector('.display')
 if(!element)return
 stopSpin=spin(element,g,loadout(g),state.motion,pilot)
 if(!element.classList.contains('webgl'))element.classList.add('artwork')
}
const modelBox=(g,character=false)=>`<div class="display" tabindex="0" aria-label="Rotate ${g.name} model. Drag or use the arrow keys. Double tap to reset."><div class="float">${character?`<img class="fallback-pilot" src="${asset('cat')}" alt="Volt Cat">`:weapon(g,'hero')}</div><div class="turn" >${icon(Rotate3d,18)} Drag to rotate 360°</div></div>`
const chosen=()=>lookOf(state.operators?.[state.hero]||{hero:state.hero,dye:[0,3,1,2,4][state.hero],suit:state.hero})
function selectLook(key,value){
 if(key==='hero')state.hero=value
 else state.operators[state.hero]=lookOf({...chosen(),[key]:value})
 save()
}
const gauge=(title,value,unit='')=>`<div class="attribute"><strong>${title}</strong><b>${value}${unit}</b><div><i style="width:${value}%"></i></div></div>`
function dress(){
 const look=chosen(),hero=pilotStats(look)
 const select=(label,field,items)=>`<label>${label}<select data-look="${field}" aria-label="${label}">${items.map((n,i)=>`<option value="${i}" ${look[field]===i?'selected':''}>${n}</option>`).join('')}</select></label>`
 pop('dress',hero.name,`<div class="bench dressing"><div>
  <div class="meta"><span class="role">${hero.role}</span>${hero.skill}</div>
  <div class="model-box">${modelBox({name:hero.name},true)}</div>
  <div class="swatches">${dyes.map((d,i)=>`<button aria-label="${d.name}" title="${d.name}" data-a="dye:${i}" style="background:linear-gradient(135deg,${d.base} 72%,${d.trim} 72%)" aria-pressed="${i===look.dye}">${i===look.dye?icon(Check,17):''}</button>`).join('')}</div>
 </div><div class="wardrobe">
  <div class="attributes">${gauge('Agility',hero.agility)+gauge('Strength',hero.strength)+gauge('Focus',hero.focus)+gauge('Drone link',hero.link)}</div>
  <p><strong>${hero.skill} • ${(hero.cooldown/1000).toFixed(1)}s</strong><br>${hero.effect}</p>
  <div class="dress-options">${select('Outfit','suit',outfits)}${select('Accessory','extra',extras)}${select('Vehicle','vehicle',motors.map(v=>v.type))}${select('Aircraft','ride',aircraft)}</div>
  <button class="primary wide" data-a="close">Done</button>
 </div></div>`)
 dialog.querySelectorAll('[data-look]').forEach(select=>select.onchange=()=>{selectLook(select.dataset.look,Number(select.value));cue('tap');preview(collection[state.gun],dialog,chosen())})
 preview(collection[state.gun],dialog,look)
}
function selectHero(id){
 selectLook('hero',id)
 render()
}
function profileBox(){
 const look=chosen(),hero=pilotStats(look)
 return `<div class="loadout pilot-card"><div class="meta"><span class="role">${hero.role}</span>${hero.skill}</div><h1>${hero.name}</h1><div class="slots">${cast.map((c,i)=>`<button class="slot hero-slot ${i===look.hero?'selected':''}" aria-label="Select ${c.name}" style="--t:${dyes[[0,3,1,2,4][i]].base}" data-a="pilot:${i}">${icon([Zap,Wind,Shield,Heart,Radio][i],24)}<small>${c.name}</small></button>`).join('')}</div></div>`
}
function characterBox() {
  const id = roster.indexOf(character)
  const type = id === 0 ? 'Hero' : groups.Operators.includes(character) ? 'Operator' :
    groups.Drones.includes(character) ? 'Drone' : mechs.includes(character) ? 'Mech' : 'Robot'
  const picks = [0, 1, 2, roster.indexOf('Titan Guardian')]
  if (!picks.includes(id)) picks[3] = id
  return `<div class="loadout character-card">
    <div class="meta"><span class="role">Lobby • ${type}</span>${id + 1} / ${roster.length}</div>
    <h1 aria-live="polite">${character}</h1>
    <div class="slots">${picks.map(i =>
      `<button class="slot" data-a="preview:${i}" aria-label="Preview ${roster[i]}" aria-pressed="${i === id}">${portrait(i)}</button>`
    ).join('')}
    <button class="all" data-a="all-characters" aria-haspopup="dialog" aria-label="All ${roster.length} characters">${icon(LayoutGrid, 20)}All ${roster.length}</button></div>
  </div>`
}
function showLobbyCharacter() {
  const display = main.querySelector('.display')
  // Preserve the signature paint of each model, independent of city weapons.
  if (!showCharacter(display, character, collection[0], true)) {
    display.classList.add('portrait-only')
    display.innerHTML = `${portrait(roster.indexOf(character))}<span>Portrait • 3D requires WebGL 2</span>`
  }
}
function pickCharacter(id) {
  character = roster[id]
  rememberCharacter(character)
  state.previewTab = 'character'
  save()
  const fromPicker = modal === 'roster'
  if (fromPicker) close()
  render()
  if (fromPicker) main.querySelector('[data-a=roster]').focus({ preventScroll: true })
}
function gunStats(g,spec){
 const rows=[['Damage',spec.damage],['Ammo',spec.capacity],['Shot interval',spec.interval+' ms'],['Shots / s',(1000/spec.interval).toFixed(1)],['Reload',(spec.recharge*focusOf(chosen())/1000).toFixed(2)+' s'],['Pulse speed',Math.round(1000*speedOf(g.id))+' u/s']]
 return `<div class="spec weapon-stats">${rows.map(([name,n])=>`<span><b>${n}</b>${name}</span>`).join('')}</div>`
}

function header() {
  return `<header><button class="brand" data-a="Play" aria-label="Bratatat home"><img alt="Volt Cat" src="${asset('cat')}">BRATATAT</button>
 <nav aria-label="Main">${['Play','Armory','Ranks'].map(label=>{
     return `<button data-a="${label}" aria-current="${page===label?'page':'false'}" class="${page === label ? 'active' : ''}">${sign(label)}${label}</button>`
   })
   .join('')}</nav>
 <div class="tools"><button class="wallet" data-a="wallet" aria-label="${state.coins} coins">${coin}${state.coins.toLocaleString('en-US')}</button>
 <button class="square audio" aria-label="Toggle sound" data-a="sound">${icon(state.sound ? Volume2 : VolumeX)}</button>
 <button class="square" aria-label="Settings" data-a="settings">${sign('gear',24)}</button></div></header>`
}
function lobby() {
  const g = collection[state.gun],
    owned = state.owned
  const showRoster = state.previewTab === 'character', pilotPreview = state.previewTab === 'pilot'
  const item = showRoster ? 'character' : pilotPreview ? 'pilot' : 'weapon'
  let quick = owned.slice(0, 4)
  if (!quick.includes(g.id)) quick[3] = g.id
  return `<div class="lobby">
 <button class="profile" data-a="Ranks">${badge(rank())}<div><strong>${ranks[rank()]}</strong>${starRow()}<small>${state.rating.toLocaleString('en-US')} MMR</small></div>${icon(ChevronRight, 17)}</button>
 <button class="place" data-a="locations" aria-label="Choose arena" aria-haspopup="dialog">${locationSign(field(),[4,5].includes(mode))}<span><small>${[4,5].includes(mode)?'CAMERA':field()?field().label+'  •  3D':'ARENA'}</small><strong>${[4,5].includes(mode)?'Camera':field()?.area||locations[state.scene][1]}</strong></span>${sign('down',18)}</button>
 ${showRoster ? `<div class="display character-stage"><div class="turn">${icon(Rotate3d,18)} Drag to rotate 360°</div></div>`
    : pilotPreview ? modelBox({name:pilotStats(chosen()).name},true) : modelBox(g)}
 <div class="quick-tools">
 <div class="preview-tabs">
  <button data-a="roster" aria-pressed="${showRoster}" aria-haspopup="dialog">${icon(LayoutGrid,16)} Characters ${icon(ChevronDown,14)}</button>
  <button data-a="gun-view" aria-pressed="${state.previewTab === 'gun'}">${icon(Crosshair,16)} Gun</button>
  <button data-a="hero-view" aria-pressed="${pilotPreview}">${icon(UserRound,16)} Pilot</button>
 </div>
 ${showRoster ? `<button class="utility tide-link" data-a="play-volt" aria-label="Play as Volt in Tidebreak">${icon(Waves,20)} Play as Volt</button>`
   : `<button class="utility" data-a="workshop" aria-label="Customize">${sign('adjust',20)}<span>Customize</span></button>`}
 <button class="utility" data-a="drones" aria-label="Drones">${sign('wing',21)}<span>Drones</span></button>
 <button class="utility online" data-a="friends">${sign('party',21)} Online</button>
 </div>
 <button aria-label="Previous ${item}" class="arrow prev" data-a="prev">${sign('prev',30)}</button>
 <button aria-label="Next ${item}" class="arrow next" data-a="next">${sign('next',30)}</button>
 ${showRoster ? characterBox() : pilotPreview ? profileBox() : `<div class="loadout"><div class="meta">${tierTag(g)} <span>${g.type}${g.finish ? ' • ' + g.finish : ''}</span></div>
 <h1>${g.name}</h1>
 <div class="slots">${quick.map((id) => `<button aria-label="Equip ${collection[id].name}" style="--t:${collection[id].color}" class="slot ${id === g.id ? 'selected' : ''}" data-a="equip:${id}">${weapon(collection[id])}</button>`).join('')}
 <button aria-label="View armory" class="all" data-a="Armory">${icon(LayoutGrid, 26)}</button></div></div>`}
 <div class="launch">
 <button class="selector" data-a="modes" aria-haspopup="dialog">${modeSign(mode)}<div><small>${modeMeta[mode]}</small><strong>${modes[mode]}</strong></div>${sign('down',24)}</button>
 <button class="primary start" data-a="start">${sign('play',30)} Play</button></div>
 </div>`
}
const bench=workbench({state,collection,modelBox,weapon,tierTag,loadout,icon,chosen,coin})
function studio(n=state.gun,skins=false){
  page='Armory'
  bench.open(n,skins)
  render()
}
function catalog() {
  return `<section class="panel panel-collection"><div class="heading"><button data-a="return-studio">${icon(ChevronLeft,19)} Armory</button><h2>Collection</h2><span>${state.owned.length} / ${collection.length} owned</span></div>
 <div class="filters"><label>${icon(Search, 18)}<input placeholder="Search models and finishes" maxlength="35"></label>
 <select aria-label="Category" id="category">${['All', ...new Set(categories)].map((t) => `<option value="${t}" ${t === cat ? 'selected' : ''}>${t === 'All' ? 'All types' : t}</option>`).join('')}</select>
 <select aria-label="Tier" id="quality">${['All', ...tiers].map((t) => `<option value="${t}" ${t === quality ? 'selected' : ''}>${t === 'All' ? 'All tiers' : t}</option>`).join('')}</select>
 <button class="secondary ${onlyOwned ? 'on' : ''}" data-a="owned">Owned</button></div><div class="grid"></div></section>`
}
function fill() {
  $('.grid').innerHTML =
    collection
      .filter(
        (g) =>
          (cat === 'All' || g.type === cat) &&
          (quality === 'All' || tiers[g.tier] === quality) &&
          (!onlyOwned || state.owned.includes(g.id)) &&
          [g.name, g.finish, g.type]
            .join(' ')
            .toLowerCase()
            .includes(query.trim().toLowerCase()),
      )
      .map(
        (g) =>
          `<button class="item" style="--t:${g.color}" data-a="inspect:${g.id}"><div>${tierTag(g)}${state.gun === g.id ? icon(Check) : state.owned.includes(g.id) ? 'Owned' : coin + g.price}</div>${weapon(g)}<strong>${g.name}</strong><small>${g.finish || 'Original'} • ${g.type}</small></button>`,
      )
      .join('') || '<p>No matching weapons.</p>'
}
function ladder() {
  return `<section class="panel"><div class="heading"><h2>Ranks</h2><span>${state.xp} XP</span></div>
 <div class="stats">${[
   ['Duel MMR', state.rating],
   ['Duel wins', state.wins],
   ['Best wave', state.best],
 ]
   .map(([name, n]) => `<div><small>${name}</small><strong>${n}</strong></div>`)
   .join('')}</div>
 <p>Earn a star every 100 XP. Five stars promote you to the next rank. Online duels adjust your matchmaking rating (MMR) based on the result and your opponent’s rating.</p>
 <div class="ladder">${ranks.map((name, i) => `<div class="${rank() === i ? 'current' : ''}">${badge(i)}<strong>${name}</strong>${rank() === i ? starRow() : ''}<small>${rank() > i ? 'Achieved' : rank() === i ? (rank() === 7 ? 'Max rank' : 500 - (state.xp % 500) + ' XP to promote') : i * 500 + ' XP'}</small></div>`).join('')}</div></section>`
}
function render() {
  stopPreview()
  document.body.classList.toggle('reduced', !state.motion)
  document.body.classList.toggle('sub', page !== 'Play')
  main.innerHTML =
    page==='Armory'?bench.html():header() + (page === 'Play' ? lobby() : page === 'Collection' ? catalog() : ladder())
  if(page==='Armory'){
    preview(bench.g())
    bench.mount(main)
  }
  if (page === 'Collection') {
    $('input').value = query
    $('input').oninput = (e) => {
      query = e.target.value
      fill()
    }
    $('#category').onchange = (e) => {
      cat = e.target.value
      fill()
    }
    $('#quality').onchange = (e) => {
      quality = e.target.value
      fill()
    }
    fill()
  }
  if (page === 'Play') {
    if (state.previewTab === 'character') showLobbyCharacter()
    else preview(collection[state.gun], main, state.previewTab === 'pilot' ? chosen() : null)
  }
}
function pop(kind, title, body, back = true) {
  if (dialog.contains($('output'))) {
    $('output').classList.remove('show')
    document.body.append($('output'))
  }
  modal = kind
  dialog.innerHTML = `${back ? `<button class="square close" aria-label="Close" data-a="close">${icon(X)}</button>` : ''}<h2>${title}</h2>${body}`
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
}
function close() {
  if (dialog.contains($('output'))) {
    $('output').classList.remove('show')
    document.body.append($('output'))
  }
  if(modal==='workshop'||modal==='inspect'||modal==='dress'){
    stopPreview()
    if(page==='Play'&&!round)render()
  }
  if(modal==='terminal'){stopShop?.();stopShop=null}
  if (['paused','leave','terminal','environment'].includes(modal)) {
    round?.resume()
  }
  if (['queue','room','marker','scan','align'].includes(modal)){requestId++;disconnect();stopCamera();if(!stopSpin)render()}
  if (modal === 'camera') requestId++
  modal = ''
  dialog.close()
}
function settings() {
  pop(
    'settings',
    'Settings',
    `<button class="option" data-a="controls">${icon(Joystick)}<div><strong>Controls & HUD</strong><small>Layout, sensitivity and aim</small></div>${icon(ChevronRight,18)}</button><button class="option" data-a="graphics">${icon(SlidersHorizontal)}<div><strong>Graphics</strong><small>${state.graphics} • ${state.fps} FPS limit</small></div>${icon(ChevronRight,18)}</button><button class="option" data-a="environment">${icon(CloudSun)}<div><strong>City & weather</strong><small>Lighting, street activity and traffic</small></div>${icon(ChevronRight,18)}</button>` + [
      ['sound', 'Sound effects', Volume2],
      ['motion', 'Motion effects', Flame],
      ['electric','Neon electricity',Zap],
      ...(state.aurora?[['auroraActive','Aurora core finish',Diamond]]:[]),

      ['vibration','Haptics on supported devices',Vibrate],
      ['gyro', 'Phone aim in Camera Rush', Camera],
    ]
      .map(
        ([key, title, ico]) =>
          `<button class="option" data-a="${key}" aria-pressed="${state[key]}">${icon(ico)}${title}<i class="switch"></i></button>`,
      )
      .join('') +
      `<label class="volume">Volume<input type="range" min="0" max="100" value="${state.volume}"><span>${state.volume}%</span></label><p>Camera mode overlays drones on your surroundings. Video stays on this device. Play seated with a clear view.</p>${document.fullscreenEnabled ? `<button class="secondary wide" data-a="fullscreen">${icon(document.fullscreenElement ? Minimize : Maximize)} Toggle fullscreen</button>` : ''}<button class="secondary wide" data-a="help">${icon(Info)} How to play</button>`,
  )
}
dialog.addEventListener('input', (e) => {
  if (e.target.type !== 'range'||!e.target.closest('.volume')) return
  state.volume = Number(e.target.value)
  e.target.nextElementSibling.textContent = state.volume + '%'
  volume()
  save()
})
dialog.addEventListener('change', (e) => {
  if (e.target.type === 'range') cue('tap')
})
function equip(id) {
  if (!state.owned.includes(id)) return
  state.previewTab = 'gun'
  if(state.reserve%7===id%7)state.reserve=state.gun
  state.gun = id
  page = 'Play'
  save()
  close()
  render()
  tone(350, 0.15, 800)
}
function inspect(id,custom=false) {
 const g=collection[id],owned=state.owned.includes(id),mods=loadout(g),spec=stats(id)
 const opts=[['silencer','Silencer',Volume1,'Softer sound and flash'],['laser','Laser',ScanLine,'Start with beam active'],['scope','Sniper scope',Focus,'Boost scope to 2.5×']]
 const actions=opts.map(([key,label,shape,note])=>`<button class="component" data-a="mod:${key}" aria-pressed="${mods[key]}">${icon(shape,24)}<span><strong>${label}</strong><small>${note}</small></span><i>${mods[key]?icon(Check,16):'+'}</i></button>`).join('')
 pop(custom?'workshop':'inspect',g.name,`<div class="bench">
   <div><div class="meta">${tierTag(g)} ${g.type} • ${g.finish||'Original'}</div>
   <div class="model-box">${modelBox(g)}</div>
   ${gunStats(g,spec)}</div>
   <div class="mods">${actions}
   <button class="primary wide" data-a="${custom?'close':(owned?'equip':'buy')+':'+id}">${custom?'Done':owned?'Equip':'Unlock & equip '+coin+g.price}</button></div></div>`)
 dialog.dataset.model=id
 preview(g,dialog)
}
function drones(){
 pop('drones','Drone bay',`<div class="fleet">${droneBay.map(({name,cost,color},i)=>`<button class="option drone-row ${state.drone===i?'on':''}" data-a="drone:${i}" style="--d:${color}">
 ${icon(Drone,31)}<div><strong>${name} <em>${roles[i]}</em></strong><small>${['Pulse escort','Extended scan','Shield pulses','Heal & revive','Ammo resupply','Heavy pulses'][i]} • 150 HP</small></div>
 ${state.drone===i?icon(Check):state.ownedDrones.includes(i)?'Equip':coin+' '+cost}</button>`).join('')}</div>
 <p>Deploy for a team scan. Flights last up to 9.5 seconds. Tap again to recall. Low battery triggers automatic return.</p>`)
}
function disconnect() {
 const previous=match
 match=null
 previous?.close()
}
function stopCamera() {
  endScan()
  roomCamera?.stop();roomCamera=null;preparing=false;latestRoom=null
  tracker?.stop();tracker=null
  cameraStream?.getTracks().forEach((t) => t.stop())
  cameraStream = null
}
function home() {
  setPlaying(false)
  requestId++
  disconnect()
  stopShop?.();stopShop=null
  round?.destroy()
  round = null
  stopCamera()
  modal = ''
  dialog.close()
  main.hidden = false
  page = 'Play'
  render()
}
function failed(reason) {
  home()
  pop('lost','Connection ended',`<p>${reason} Your rating is unchanged.</p><button class="primary wide" data-a="friends">Play online</button><button class="secondary wide" data-a="home">Lobby</button>`)
}
function onlineAvailable(){
 if(window.brAssets||location.protocol==='file:'){
   pop('local','Online play','<p>This copy works offline. Open the hosted game to invite friends or enter matchmaking.</p><a class="play-link" href="https://bratatat-volt-cat.xgk4cqwc72.chatgpt.site/" target="_blank" rel="noopener noreferrer">Open online game</a><button class="secondary wide" data-a="mode:0">Select Drone Rush</button>')
   return false
 }
 if(!navigator.onLine){failed('Reconnect to play online.');return false}
 return true
}
let stopScan,roomCamera,latestRoom,preparing=false,hasVenues=false
let playlist='free',alignFloor=false
function endScan(){
 stopScan?.();stopScan=null
}
function cameraMenu(room=''){
 endScan()
 if(!onlineAvailable())return
 const alias=$('#pilot-name')
 if(alias){
  state.name=alias.value.replace(/[^A-Za-z0-9 _-]/g,'').trim().slice(0,14)||state.name
  save()
 }
 pop('cameraMenu',room?'Private invitation':'Camera Party',room?codeForm(room):choice(icon,playlist,alignFloor))
 if(room)bindCode()
 else bindFormat(dialog,(mode,floor)=>{playlist=mode;alignFloor=floor})
}
function bindCode(){
 const input=$('#camera-code')
 input.oninput=()=>input.value=input.value.toUpperCase().replace(/[^A-Z2-9]/g,'')
 input.onkeydown=e=>{if(e.key==='Enter')cameraAction('join')}
}
function showCameraRoom(data){
 latestRoom=data
 if(data.roster.some(m=>m.id===data.seat&&m.ready))preparing=false
 if(modal==='align')return
 const timer=Math.ceil((data.autoStart??-1000)/1000)
 const key=JSON.stringify([data.room,data.playlist,data.floor,data.roster,data.owner,data.venueReady,timer,preparing])
 if(modal==='room'&&roomDetail===key)return
 roomCode=data.room;roomDetail=key
 pop('room',data.quick?'Public room':'Private room',lobbyView(icon,data,preparing,hasVenues,platform))
 const canvas=$('.cam-invite canvas')
 if(canvas)drawInvite(canvas,publicOrigin,data.room).catch(()=>{canvas.hidden=true;toast('Share the room code instead.')})
}
async function cameraAction(op){
 if(op==='scan'){
  if(!isSecureContext||!navigator.mediaDevices?.getUserMedia){cameraAction('code');toast('Camera unavailable. Enter the room code.');return}
  pop('scan','Scan room QR',`<section class="cam-reader"><video autoplay playsinline muted></video><div>
    <p role="status">Center the host’s QR code. Video stays on this device.</p>
    <button class="secondary wide" data-a="camera:code">Enter room code</button>
    <button class="secondary wide" data-a="party-menu">Back</button></div></section>`)
  stopScan=scanRoom($('.cam-reader video'),publicOrigin,cameraMenu,msg=>{
   if(modal==='scan')$('.cam-reader p').textContent=msg
  })
  return
 }
 if(op==='code'){
  endScan();pop('cameraMenu','Enter room code',codeForm());bindCode();return
 }
 if(op==='public'){
  pop('cameraMenu','Public room',publicQueue(playlist))
  return
 }
 const room=op==='join'?$('#camera-code').value.trim().toUpperCase():undefined
 if(op==='join'&&!/^[A-Z2-9]{5}$/.test(room))return toast('Enter a five-character room code')
 if(native&&!import.meta.env.VITE_GAME_SERVER&&!servers.some(s=>s.origin===publicOrigin))return failed('This build needs a configured camera room service.')
 const needsCamera=op==='quick'||op==='ready'
 if(needsCamera&&(!window.isSecureContext||!canLocate()||!navigator.mediaDevices?.getUserMedia))return failed('Use HTTPS and enable camera and location permissions.')
 if(op==='ready'&&(!roomCamera||preparing))return
 const id=++requestId
 const floor=op==='ready'&&latestRoom?.floor
 const permission=needsCamera&&(state.gyro||floor)?allowTilt():false
 if(op!=='ready'){
  stopPreview()
  pop('queue',op==='quick'?'Public room':'Private room','<p>Connecting to Camera Party…</p><button class="secondary wide" data-a="close">Cancel</button>')
  try{
   const response=await fetch(endpoint('/api/transport'),{cache:'no-store',signal:AbortSignal.timeout(5000)})
   const details=response.ok&&await response.json()
   if(id!==requestId)return
   if(!details.camera)return failed('This service does not support camera rooms.')
   hasVenues=details.venues
  }catch{if(id===requestId)failed('Could not reach the camera room service.');return}
  roomCamera=roomSession(failed)
  if(!needsCamera)return beginMatch(op,room,1,'camera')
 }
 if(!hasVenues)return failed('This server needs an approved venue for camera play.')
 preparing=true
 if(op==='ready')showCameraRoom(latestRoom)
 else dialog.querySelector('p').textContent='Checking camera and location…'
 gyroAllowed=await permission
 if(id!==requestId)return
 roomCamera.prepare(stream=>{
  if(id!==requestId)return
  cameraStream=stream
  if(op==='quick')beginMatch(op,undefined,1,'camera')
  else {
   if(modal==='align'){modal='room';roomDetail='';showCameraRoom(latestRoom)}
   match.action('ready')
  }
 },{gyro:gyroAllowed,align:floor?(tracking,video,done)=>{
   pop('align','Align floor',alignmentView(tracking.native))
   return showAlignment(dialog,tracking,video,done)
 }:null})
}
function partyMenu(code=''){
 if(!onlineAvailable())return
 pop('party','Tag duel',`<div class="network-form">
 <p>Use a matched pair of venue tags. Each player holds one upright beside them. Face each other from stationary spots and keep the other tag visible. Only the tag scores hits. Never play near traffic or bystanders.</p>
 <p>Each match uses the rear camera and sends your current location to the server to check venue access. Fixes are discarded after each check. Video stays here. Leaving stops both sensors.</p>
 <button class="primary wide" data-a="party:quick">Agree & find a nearby rival</button>
 <button class="secondary wide" data-a="party:create">Agree & create private duel</button>
 <div class="join-line"><input id="party-code" aria-label="Camera room code" value="${code}" maxlength="5" placeholder="CODE"><button class="primary" data-a="party:join">Agree & join</button></div></div>`)
}
async function startParty(op){
 const code=op==='join'?$('#party-code').value.trim().toUpperCase():undefined
 if(op==='join'&&!/^[A-Z2-9]{5}$/.test(code))return toast('Enter a five-character room code')
 if(native&&!import.meta.env.VITE_GAME_SERVER&&!servers.some(s=>s.origin===publicOrigin))return failed('This native build needs a configured venue service.')
 if(!window.isSecureContext||!canLocate()||!navigator.mediaDevices?.getUserMedia)return failed('This device needs HTTPS, camera and location access.')
 const id=++requestId
 const permission=state.gyro?allowTilt():false
 stopPreview()
 pop('marker','Scan their tag','<video muted autoplay playsinline class="marker-preview"></video><p>Hold the phone landscape. Keep the other player’s QR tag in view while location is verified.</p>')
 try{
  const info=await fetch(endpoint('/api/transport'),{cache:'no-store',signal:AbortSignal.timeout(5000)})
  const available=info.ok&&(await info.json()).party
  if(id!==requestId)return
  if(!available)return failed('This server has no approved Camera Party venues.')
  const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{exact:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false})
  if(id!==requestId){stream.getTracks().forEach(t=>t.stop());return}
  cameraStream=stream
  const video=$('.marker-preview')
  video.srcObject=stream
  let timer
  try{
   await Promise.race([video.play(),new Promise((_,reject)=>{timer=setTimeout(reject,10000)})])
  }finally{clearTimeout(timer)}
  gyroAllowed=await permission
  if(id!==requestId)return
  stream.getVideoTracks()[0].onended=()=>{if(id===requestId)failed('Camera access lost.')}
  tracker=session(video,()=>beginMatch(op,code,1,'party'),failed)
 }catch{if(id===requestId)failed('Venue service or rear camera unavailable.')}
}
function friends(code=''){
 if(!onlineAvailable())return
 pop('online','Play online',`<div class="network-form">
 ${servers.length?`<label class="alias">Region <select id="server-region"><option disabled value="">Default host</option>${servers.map(s=>`<option ${s.origin===publicOrigin?'selected':''}>${s.name}</option>`).join('')}</select></label>`:''}
 <label class="alias">Pilot name <input id="pilot-name" maxlength="14" autocomplete="off" spellcheck="false"></label>
 <button class="option" data-a="quick">${icon(Swords,27)}<div><strong>Online Duel</strong><small>Find a live rival • 60s ranked</small></div></button>
 <button class="option" data-a="party-menu">${icon(Camera,27)}<div><strong>Camera Party</strong><small>Create room • Scan QR • Public room</small></div></button>
 <button class="option" data-a="raid">${icon(Bot,27)}<div><strong>Boss Raid</strong><small>Four allies against Colossus</small></div></button>
 <button class="option" data-a="five">${icon(UsersRound,27)}<div><strong>Create 5v5 room</strong><small>Ten pilots • 90s</small></div></button>
 <button class="option" data-a="large-room">${icon(UsersRound,27)}<div><strong>10v10 battlefield</strong><small>20 seats • ${field()?.area||'Bucana Bridge'} • 90s</small></div></button>
 <button class="option" data-a="create">${icon(UsersRound,27)}<div><strong>Create 2v2 room</strong><small>Up to four pilots • 90s team match</small></div></button>
 <div class="room-actions"><button class="secondary" data-a="free">Free-for-all</button><button class="secondary" data-a="capture">Capture flag</button><button class="secondary" data-a="domination">Domination</button></div>
 <div class="join-line"><input aria-label="Room code" id="join-code" maxlength="5" placeholder="ROOM CODE" autocapitalize="characters" spellcheck="false" autocomplete="off" value="${code}"><button class="primary" data-a="join">Join</button></div>
 </div>`)
 if($('#server-region'))$('#server-region').onchange=e=>selectServer(e.target.value)
 $('#pilot-name').value=state.name
 $('#join-code').onkeydown=e=>{if(e.key==='Enter')act('join')}
 $('#join-code').oninput=e=>e.target.value=e.target.value.replace(/[^A-Za-z2-9]/g,'').toUpperCase()
}
let roomCode='',roomDetail=''
function showRoom(data){
 const {room,owner,roster,seat,teamSize=2}=data
 const key=JSON.stringify([room,seat,owner,roster])
 if(modal==='room'&&key===roomDetail)return
 roomDetail=key;roomCode=room
 if(['raid','free','party'].includes(data.mode)){
  const party=data.mode==='party'
  pop('room',party?'Camera Party':data.mode==='raid'?'Boss Raid':'Free-for-all',`<button class="copy-code" data-a="invite"><strong>${room}</strong>${icon(Copy,18)} Copy invite</button>
  ${roster.map(m=>'<div class="pilot">'+m.name+'</div>').join('')}
  <p>${party?'Keep their tag in view. Starts when your rival joins.':owner?'CPU pilots fill empty seats.':'Waiting for the host.'}</p>
  ${owner&&!party?'<button class="primary wide" data-a="begin">Start match</button>':''}`)
  if(party&&tracker){dialog.append(tracker.video);tracker.video.play().catch(()=>failed('Camera unavailable.'))}
  return
 }
 const team=(id,title)=>`<div><h3>${title} · ${roster.filter(m=>m.team===id).length}/${teamSize}</h3>${Array.from({length:teamSize},(_,i)=>id+2*i).map(n=>{
  const member=roster.find(m=>m.id===n)
  return `<div class="pilot ${n===seat?'self':''}">${member?member.name+(n===seat?' • You':''):'Open seat'}</div>`
 }).join('')}</div>`
 const canSwitch=roster.filter(m=>m.team!==seat%2).length<teamSize
 pop('room',data.mode==='capture'?'Capture the flag':data.mode==='domination'?'Domination':teamSize+'v'+teamSize+' battlefield',`<button class="copy-code" data-a="invite"><strong>${room}</strong>${icon(Copy,18)} Copy invite</button>
 <div class="teams ${teamSize===10?'large-squad':''}">${team(0,'Cyan')+team(1,'Coral')}</div>
 <p>${owner?'Start when ready. CPU pilots take open seats.':'Waiting for the host to start.'}</p>
 <div class="room-actions">${canSwitch?'<button class="secondary wide" data-a="switch">Switch team</button>':''}${owner?'<button class="primary wide" data-a="begin">Start match</button>':''}</div>`)
}
function beginMatch(op,room,teamSize=2,kind='squad'){
 if(!onlineAvailable())return
 const alias=$('#pilot-name')
 if(alias){
   state.name=alias.value.replace(/[^A-Za-z0-9 _-]/g,'').trim().slice(0,14)||state.name
   save()
 }
 if(op==='join'&&!/^[A-Z2-9]{5}$/.test(room))return toast('Enter a five-character room code')
 if(/^#(join|party|camera)=/.test(location.hash))history.replaceState(null,'',location.pathname+location.search)
 mode=['camera','party'].includes(kind)?5:kind==='raid'?7:op==='quick'?1:3
 if(match||round)home()
 else if(!tracker&&!roomCamera)render()
 pop('queue',op==='quick'?'Finding rival':'Connecting',`<div class="radar">${icon(Radio,45)}</div>
 <strong>${op==='quick'?'Online Duel • '+state.rating+' MMR':'Squad Battle'}</strong>
 <p>${op==='quick'?'Waiting for another player. Most eliminations in 60 seconds wins.':'Opening your squad room…'}</p><button class="secondary wide" data-a="close">Cancel</button>`,false)
 const mods=loadout(collection[state.gun])
 if(tracker){
   dialog.append(tracker.video)
   tracker.video.play().catch(()=>{})
   dialog.querySelector('p').textContent='Keep their tag in view.'
   dialog.querySelector('strong').textContent='Camera Party'
 }
 if(roomCamera){
  dialog.querySelector('h2').textContent=op==='quick'?'Public room':'Private room'
  dialog.querySelector('strong').textContent='Camera Party'
  dialog.querySelector('p').textContent='Joining the lobby…'
 }
 const payload={mode:kind,consent:!!tracker||!!roomCamera,op,room,teamSize,district:field()?.id||'bucana',look:chosen(),name:state.name,rating:state.rating,gun:state.gun,drone:state.drone,mods:encodeMods(mods),reserve:state.reserve,reserveMods:encodeMods(loadout(collection[state.reserve]))}
 if(kind==='camera'&&op!=='join'){
  payload.playlist=playlist;payload.floor=op==='create'&&alignFloor
 }
 match=connect(payload,()=>round?.packet(),(data,auth)=>{
  if(data.game){
    if(data.mode==='raid')mode=7
    if(round)round.receive(data)
    else launch(data,auth)
  }else if(roomCamera)showCameraRoom(data)
  else if(!data.quick)showRoom(data)
 },failed,tracker||roomCamera)
}
async function invite(){
 const url=new URL(publicOrigin)
 url.hash=(tracker?'party=':'join=')+roomCode
 try{await navigator.clipboard.writeText(roomCamera?cameraInvite(publicOrigin,roomCode):url.href);toast('Invite link copied')}
 catch{toast('Share room code '+roomCode)}
}

async function start() {
  if(online())return mode===5?cameraMenu():mode===7?beginMatch('create',undefined,2,'raid'):mode===1?beginMatch('quick'):friends()
  if(round||cameraStream||match)home()
  if(modal)close()
  gyroAllowed=false
  if (mode===4) {
    const permission=state.gyro?allowTilt():Promise.resolve(false)
    const id = ++requestId
    pop(
      'camera',
      'Camera mode',
      '<p>Play seated, facing a clear space away from roads and bystanders. Turn the phone or swipe to aim. Video stays on your device.</p><button class="secondary wide" data-a="city">Use selected arena</button>',
    )
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      })
      if (id !== requestId) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      gyroAllowed=await permission
      if(id!==requestId){stream.getTracks().forEach(t=>t.stop());return}
      cameraStream = stream
      stream.getVideoTracks()[0].onended=()=>{if(id===requestId){home();toast('Camera disconnected.')}}
    } catch {
      if (id !== requestId) return
    }
    dialog.close()
    modal = ''
    if(!cameraStream){mode=0;toast('Camera unavailable • Using selected arena')}
    else if(state.gyro&&!gyroAllowed)toast('Phone aim unavailable • Swipe to look')
  }
  launch()
}
function launch(info = {},auth) {
  stopPreview()
  dialog.close()
  modal = ''
  main.hidden = true
  const gun=collection[state.gun]
  setPlaying(true,state.sound)
  round = arena({
    mode,info,auth,gun,mods:loadout(gun),state,
    stream: cameraStream,gyroAllowed,tracker,roomCamera,
    district:mode===4||mode===5?'':(field()?.id||(mode===6?'bucana':'')),look:chosen(),getGun:id=>collection[id],loadout,
    location: locations[online()?4:state.scene],
    cue,tone,setSpace,finish,pause,openShop,stamp,
  })
  if(document.fullscreenElement)screen.orientation?.lock?.('landscape').catch(()=>{})
}
function pause() {
  if (!round || modal) return
  round.pause()
  pop(
    online() ? 'leave' : 'paused',
    online() ? 'Leave match?' : 'Paused',
    `<p>${online() ? roomCamera?'The match continues while this menu is open. Leaving removes your virtual target and stops camera and location access.':[1,5].includes(mode)?'Leaving cancels the duel. The timer is still running.':'A CPU pilot will take your place. The timer is still running.' : mode===8?'Open four shop terminals and use the stairs behind a shop to reach its roof. Follow the lime marker on the radar. Earn 175 coins on your first circuit in each district.':mode===4?'Turn or swipe to center a virtual drone. Tap AIM to zoom. Hold FIRE to shoot. Open the drone menu for utilities.':'Move with the left stick. Look with the right stick or drag Fire while shooting. Deploy your drone to scan the arena.'}</p><button class="primary wide" data-a="close">Resume</button>${!online()&&round.zone()?`<button class="secondary wide" data-a="environment">${icon(CloudSun,17)} City & weather</button>`:''}<button class="secondary wide" data-a="${mode===2?'endPractice':'home'}">${mode===2?'End practice':'Leave match'}</button>`,
  )
}
function finish({
  wave,
  kills,
  score,
  mine,
  theirs,
  rival,
  peakCombo,
  cleared,victory,shots,hits,cameraResult,
}) {
  const previous = rank(),
    before = state.xp,
    duel = mode === 1,
    practice = mode === 2||cameraResult?.playlist==='range', titan=mode===6||mode===7||cameraResult?.playlist==='titan'
  const reward=cameraResult?.reward
  const result = reward?.result??(titan?(victory?1:-1):online() ? Math.sign(mine - theirs) : 0)
  const diff = duel
    ? Math.round(
        40 *
          ((result + 1) / 2 - 1 / (1 + 10 ** ((rival - state.rating) / 400))),
      )
    : 0
  const xp = practice
    ? 0
    : reward?.xp??kills * 5 + (titan?(victory?155:0):online() ? Math.max(result, 0) * 50 : cleared * 10)
  if(titan&&victory)state.titans=(state.titans||0)+1
  if (!practice && !online()&&!titan) state.best = Math.max(state.best, wave)
  state.rating = Math.max(1, state.rating + diff)
  state.xp += xp
  state.coins += reward?.coins??xp * 2
  const unlocked=reward?.unlock==='aurora'&&!state.aurora
  if(unlocked)state.aurora=true
  if (duel && result === 1) state.wins++
  const starCount = Math.max(
    0,
    Math.min(35, Math.floor(state.xp / 100)) - Math.floor(before / 100),
  )
  save()
  home()
  if (rank() > previous || result === 1) cue('win')
  else tone(395, 0.5, 780)
  pop(
    'result',
    cameraResult?.playlist==='survival'?(victory?'Waves cleared':'Survival over'):titan ? victory?'Colossus down':'Titan standing':practice
      ? 'Practice over'
      : online()
        ? result === 0
          ? 'Draw'
          : result > 0
            ? 'Victory'
            : 'Defeat'
        : 'Run complete',
    `
 <div class="summary">${badge(rank())}<div><strong>${rank() > previous ? 'Promoted to ' : ''}${ranks[rank()]}</strong>${starRow()}</div></div>
 ${unlocked?'<p class="aurora-unlocked">Aurora finish unlocked · Available in Settings</p>':''}
 <h3>${cameraResult?playlists[cameraResult.playlist].name+' · '+(cameraResult.coop?mine+' team points':mine+' vs '+theirs):titan?'Titan Protocol • '+(state.titans||0)+' clears':online() ? mine + ' vs ' + theirs : practice ? 'Practice' : 'Wave ' + wave + ' • ' + score + ' points'}</h3>
 <p>${shots?Math.round(100*hits/shots)+'% accuracy • ':''}${kills} ${online()?'elimination'+(kills===1?'':'s'):'drone'+(kills===1?'':'s')+' destroyed'}${duel ? ' • ' + (diff >= 0 ? '+' : '') + diff + ' MMR' : peakCombo ? ' • Best combo ×' + peakCombo : ''}</p>
 ${practice ? '' : `<div class="rewards">+${xp} XP <span>${coin} +${2 * xp}</span>${starCount ? '★ +' + starCount + ' star' + (starCount === 1 ? '' : 's') : ''}</div>`}
 <button class="primary wide" data-a="start">Play again</button><button class="secondary wide" data-a="home">Lobby</button>`,
  )
}
function act(action) {
  const [a, value] = action.split(':'),
    id = Number(value)
  if (a !== 'sound') cue(a === 'start' ? 'start' : 'tap')
  if(a==='Armory')return studio()
  if (['Play', 'Ranks'].includes(a)) {
    page = a
    render()
    return
  }
  switch (a) {
    case 'next':
    case 'prev': {
      if (state.previewTab === 'character') {
        pickCharacter((roster.indexOf(character) + (a === 'next' ? 1 : -1) + roster.length) % roster.length)
        break
      }
      if(state.previewTab==='pilot'){selectHero((state.hero+(a==='next'?1:-1)+cast.length)%cast.length);break}
      const arr = state.owned
      equip(
        arr[
          (arr.indexOf(state.gun) + (a === 'next' ? 1 : -1) + arr.length) %
            arr.length
        ],
      )
      break
    }
    case 'friends':friends();break
    case 'party-menu':cameraMenu();break
    case 'camera':cameraAction(value);break
    case 'tag-duel':partyMenu();break
    case 'party':startParty(value);break
    case 'five':beginMatch('create',undefined,5);break
    case 'raid':case 'free':case 'capture':case 'domination':beginMatch('create',undefined,2,a);break
    case 'large-room':beginMatch('create',undefined,10);break
    case 'quick':
    case 'create':beginMatch(a);break
    case 'join':beginMatch('join',$('#join-code').value.trim().toUpperCase());break
    case 'switch':match?.action('switch');break
    case 'begin':match?.action('start');break
    case 'invite':invite();break
    case 'group':locationPicker(value);break
    case 'field':state.field=value;if([4,5].includes(mode)||mode===8&&!field()?.urban)mode=0;save();close();render();break
    case 'pilot':selectHero(id);break
    case 'dye':selectLook('dye',id);dress();break
    case 'all-characters':
    case 'roster':openRoster(dialog, pop, character);break
    case 'preview':
    case 'character':pickCharacter(id);break
    case 'gun-view':
    case 'hero-view':
      state.previewTab = a === 'gun-view' ? 'gun' : 'pilot'
      save()
      render()
      break
    case 'workshop':if(state.previewTab==='pilot')dress();else studio();break
    case 'sample':bench.pick(id);render();break
    case 'shelf':bench.show(id);render();break
    case 'cycle':bench.shift(id);render();break
    case 'browse':page='Collection';render();break
    case 'return-studio':page='Armory';render();break
    case 'reserve':{
       if(!state.owned.includes(id)||id===state.gun)break
       if(state.gun%7===id%7)return toast('Choose a different model for your backup')
       state.reserve=id;render();toast(collection[id].name+' set as backup');break
    }
    case 'fit':{
       const g=bench.g(),mods=state.mods[g.base]||{}
       mods[value]=!mods[value];state.mods[g.base]=mods;save()
       const button=main.querySelector('[data-a="fit:'+value+'"]')
       button.setAttribute('aria-pressed',mods[value])
       button.querySelector('small').textContent=mods[value]?'Active':'Off'
       button.lastElementChild.outerHTML=icon(mods[value]?Check:CirclePlus,16)
       main.querySelector('[data-lead="'+value+'"]').classList.toggle('fitted',mods[value])
       preview(g)
       break
    }
    case 'mod':{
      const model=Number(dialog.dataset.model),g=collection[model]
      const mods=state.mods[g.base]||{}
      mods[value]=!mods[value];state.mods[g.base]=mods;save()
      const toggle=dialog.querySelector('[data-a="mod:'+value+'"]')
      toggle.setAttribute('aria-pressed',mods[value])
      toggle.querySelector('i').innerHTML=mods[value]?icon(Check,16):'+'
      preview(g,dialog)
      break
    }
    case 'endPractice':round?.complete();break
    case 'drones':drones();break
    case 'drone':{
      const d=droneBay[id]
      if(!state.ownedDrones.includes(id)){
        if(d.cost>state.coins)return toast('Earn '+(d.cost-state.coins)+' more coins to unlock '+d.name)
        state.ownedDrones.push(id);state.coins-=d.cost
      }
      state.drone=id
      save();close();render();cue('scan');toast(d.name+' equipped')
      break
    }

    case 'owned':
      onlyOwned = !onlyOwned
      render()
      break
    case 'inspect':
      studio(id,true)
      break
    case 'buy': {
      const g = collection[id]
      if (state.coins < g.price) {
        toast('Earn ' + (g.price - state.coins) + ' more coins in Drone Rush')
        break
      }
      if (!state.owned.includes(id)) {
        state.coins -= g.price
        state.owned.push(id)
      }
      equip(id)
      toast('Unlocked ' + g.name + ' • ' + g.finish)
      break
    }
    case 'equip':
      equip(id)
      break
    case 'wallet':
      pop(
        'wallet',
        'Coins',
        `<h3>${coin} ${state.coins.toLocaleString('en-US')}</h3><p>Destroy drones for 10 coins each. Clear a Drone Rush wave for 20 extra coins or win a duel for 100 extra. Spend coins on permanent finishes and companion drones.</p><button class="primary wide" data-a="shop">Open armory</button>`,
      )
      break
    case 'shop':
      close()
      studio()
      break
    case 'environment':worldOptions({pop,state,icon,save,dialog,close,cue,round});break
    case 'controls':controlsPanel(dialog,state,save,pop,guns);break
    case 'graphics':graphicsPanel(dialog,state,save,pop);break
    case 'settings':
      settings()
      break
    case 'help':
      pop(
        'help',
        'How to play',
        '<p>Move with the left stick or WASD. Look with the right stick or arrow keys. Drag Fire to turn while shooting, hold Space, or tap the target. Push the aim stick to its edge to fire automatically. You can turn that off in Settings.</p><p>Tap the ammo bar or R to reload. C opens the scope, Z changes zoom and L toggles the laser. Tap Drone or press Q for a 5-second scan. Three direct eliminations in one life earn a team scan outside camera modes. Cyan dots are teammates. Red dots mark rivals.</p><p>In Drone Rush, move away from the glowing shots and stop drones before their rings fill. Green drones restore a shield. Every fifth wave brings a boss. Practice is unranked.</p><p>In City Patrol, follow the radar to all four terminals and a rooftop. Tap Open or press I by the console inside each store. Press G to ride, T to fly, X to switch weapons, F to jump, B to crouch and Shift to sprint.</p><p>Camera Rush uses your rear camera and optional phone motion. Point at the center of your play space and tap Recenter. For multiplayer, choose Online → Camera Party. Create a room, scan a host’s QR code, or join a public room. Aim at marked shield cores or virtual enemies. Look down to collect supplies. Shared floor uses two common marks. Turn or swipe in virtual stations.</p><button class="secondary wide" data-a="settings">Back to settings</button>',
      )
      break
    case 'sound':
    case 'motion':
    case 'vibration':
    case 'auroraActive':
    case 'electric':
    case 'edgeFire':
    case 'gyro':
      state[a] = !state[a]
      if (a === 'sound') {
        volume()
        if (state.sound) cue('tap')
      }
      save()
      render()
      if (modal === 'settings') settings()
      break
    case 'fullscreen':
      ;(document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen()
      )
        .then(settings)
        .catch(() => toast('Fullscreen unavailable'))
      break
    case 'close':
      if (modal === 'queue') stopCamera()
      close()
      break
    case 'locations':
      locationPicker()
      break
    case 'scene':
      if(id===5)mode=4
      else {if(online()||mode===4||mode===6||mode===8)mode=0;state.scene=id;state.field=''}
      save()
      close()
      render()
      break
    case 'play-volt':return openLobby('tidebreak')
    case 'arcade':
    case 'tidebreak':
      return openLobby(a)
    case 'modes':
      pop(
        'modes',
        'Game mode',
        '<div class="modes-grid">'+modes.map((name,i)=>
         `<button class="option mode ${mode===i?'on':''}" data-a="mode:${i}">${icon([Crosshair,Swords,Shield,UsersRound,Camera,ScanFace,Bot,Radio,MapPinned][i],24)}<div><strong>${name}</strong><small>${['Endless drone waves','60-second ranked match','Unlimited shields','2v2 or 10v10 with friends','Turn your phone to aim','QR invites or public room','Offline • Colossus','4 pilots • Colossus','Shops, rooftops & traffic'][i]}</small></div>${mode===i?icon(Check,17):''}</button>`).join('')+`
          <button class="option mode" data-a="arcade">${icon(UsersRound,24)}<div><strong>Arcade</strong><small>21 characters & classic duels</small></div></button>
          <button class="option mode" data-a="tidebreak">${icon(Waves,24)}<div><strong>Tidebreak</strong><small>Explore the lagoon as Volt</small></div></button></div>`
      )
      break
    case 'mode':
      mode = id
      if(mode===8&&!field()?.urban){state.field=field()?.city==='bgc'&&districts.prism?'prism':'palma';save()}
      if([1,3,6,7].includes(mode)&&!field())state.field='bucana'
      close()
      render()
      break
    case 'city':
      requestId++
      mode=0
      save()
      start()
      break
    case 'start':
      start()
      break
    case 'exit':if(native)exitGame();break
    case 'home':
      home()
      break
  }
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-a]')
  if (a) act(a.dataset.a)
})
dialog.oncancel = (e) => {
  e.preventDefault()
  act('close')
}
dialog.onclick = (e) => {
  const box = dialog.getBoundingClientRect()
  if (
    e.target === dialog &&
    (e.clientX < box.left ||
      e.clientX > box.right ||
      e.clientY < box.top ||
      e.clientY > box.bottom)
  )
    act('close')
}
window.addEventListener('keydown', (e) => {
  if (dialog.open || e.target.matches?.('input,select')) return
  if (round) {
    if (e.key === 'Escape') {
      e.preventDefault()
      pause()
    }
    return
  }
  if(page==='Armory'&&['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault()
    act('cycle:'+(e.key==='ArrowLeft'?-1:1))
  }
  if(e.key==='Escape'&&page!=='Play')act(page==='Collection'?'return-studio':'Play')
  if (page === 'Play' && ['ArrowLeft', 'ArrowRight'].includes(e.key))
    act(e.key === 'ArrowLeft' ? 'prev' : 'next')
})
window.addEventListener('pagehide', () => {
  if (round || cameraStream || match || stopScan || roomCamera) home()
  requestId++
})
platformEvents({
 background(){
   if(tracker||roomCamera||stopScan||modal==='queue'||modal==='marker'){home();return}
   if(round&&!modal)pause()
   cameraStream?.getTracks().forEach(t=>t.enabled=false)
 },
 foreground(){
   cameraStream?.getTracks().forEach(t=>t.enabled=true)
   match?.recover?.()
 },
 network(connected){if(connected)match?.recover?.()},
 audio:interrupt,
 back(){
   if(modal)close()
   else if(round)pause()
   else if(page!=='Play')home()
   else pop('exit','Leave BRATATAT?','<button class="primary wide" data-a="close">Keep playing</button><button class="secondary wide" data-a="exit">Exit game</button>')
 }
})
$('#particles').innerHTML = Array.from(
  { length: 14 },
  () =>
    `<i style="left:${Math.random() * 100}%;animation-delay:-${Math.random() * 12}s;animation-duration:${6 + Math.random() * 7}s"></i>`,
).join('')
render()
const invitation=location.hash.match(/^#join=([A-Z2-9]{5})$/i)
const partyInvitation=location.hash.match(/^#party=([A-Z2-9]{5})$/i)
const cameraInvitation=invitationCode(location.href,publicOrigin)
if(cameraInvitation)cameraMenu(cameraInvitation)
window.addEventListener('hashchange',()=>{
 const code=invitationCode(location.href,publicOrigin)
 if(code&&!round&&!match&&!roomCamera&&!cameraStream&&!tracker&&!modal)cameraMenu(code)
})
if(partyInvitation)partyMenu(partyInvitation[1].toUpperCase())
if(invitation)friends(invitation[1].toUpperCase())
if (browseCharacters && !modal) openRoster(dialog, pop, character)
if (
  !native && !window.brAssets &&
  location.protocol !== 'file:' &&
  'serviceWorker' in navigator
)
  navigator.serviceWorker
    .register('/sw.js')
    .catch(() => toast('Offline cache unavailable'))
