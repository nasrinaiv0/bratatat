import './styles.js'
import { openLobby } from '../lobbies.js'
import { endpoint, websocketURL, publicOrigin } from '../native.js'
import { groups, roster } from '../characters/roster.js'
import { showCharacter } from '../characters/viewer.js'
import { makeAudio } from '../audio.js'
import { asset } from '../assets.js'
import { changeControl, controlOptions, restoreControls } from '../tide/settings.js'
import {
  createElement,
  Gamepad2,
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
  Check,
  Swords,
  Camera,
  Pause,
  RotateCw,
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
  Waves,
} from 'lucide'
import { crest, finish as colorFinish } from '../finishes.js'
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
const presets = ['Low', 'Medium', 'High', 'Ultra', 'Extreme', 'Cinematic']
const state = {
  coins: 1250,
  rating: 1000,
  xp: 0,
  best: 0,
  wins: 0,
  owned: [0, 1, 2, 3, 4, 5, 6],
  gun: 0,
  character: roster[0],
  scene: 0,
  volume: 72,
  sound: true,
  motion: !matchMedia('(prefers-reduced-motion: reduce)').matches,
  camera: false,
  ...readSave(),
}
restoreControls(state)
if (!roster.includes(state.character)) state.character = roster[0]
if (!Number.isInteger(state.graphics) || !presets[state.graphics])
  state.graphics = matchMedia('(pointer: coarse)').matches ? 1 : 2
function readSave() {
  try {
    const saved = localStorage.getItem('bratatatArcade')
    if (saved) return JSON.parse(saved)
    const legacy = JSON.parse(localStorage.getItem('bratatat') || '{}')
    return roster.includes(legacy?.character) && Number.isInteger(legacy.graphics) ? legacy : {}
  } catch {
    return {}
  }
}
const save = () => {
  try {
    localStorage.setItem('bratatatArcade', JSON.stringify(state))
  } catch {
    toast('Storage unavailable • Progress lasts this session')
  }
}
const { tone, cue, volume } = makeAudio(state)
const locations = [
  ['mayon', 'Mayon Volcano', 'Albay'],
  ['palawan', 'Big Lagoon', 'El Nido, Palawan'],
  ['bohol', 'Chocolate Hills', 'Bohol'],
  ['banaue', 'Batad Terraces', 'Banaue, Ifugao'],
  ['sky', 'Neon City', 'Rooftop'],
]
function locationPicker() {
  pop(
    'locations',
    'Choose arena',
    `<div class="scenes">${locations.map(([file, name, region], i) => `<button class="scene" data-a="scene:${i}" aria-pressed="${!state.camera && state.scene === i}"><img alt="" src="${asset(file)}"><div><strong>${name}</strong><small>${region}</small></div>${!state.camera && state.scene === i ? icon(Check) : ''}</button>`).join('')}<button class="scene live" data-a="scene:5" aria-pressed="${state.camera}">${icon(Camera, 30)}<div><strong>Camera</strong><small>Live surroundings</small></div>${state.camera ? icon(Check) : ''}</button></div><p>Choose a backdrop for Drone Rush and Practice. Camera video stays on this device.</p>`,
  )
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
]
const tiers = ['Common', 'Rare', 'Epic', 'Legendary', 'Mythic'],
  colors = ['#c1d0e6', '#59ccff', '#c391ff', '#ffbc45', '#ff658c']
const collection = Array.from({ length: skins.length * 7 }, (_, id) => {
  const base = id % 7,
    skin = Math.floor(id / 7),
    tier = skin ? (skin + base * 2) % 5 : [2, 4, 3, 1, 4, 3, 1][base]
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
  }
})
const weapon = (g, cls = '') =>
  `<span class="weapon ${cls} ${g.skin ? 'painted' : ''}" style="--art:url('${asset(g.base)}');--paint:${g.paint};--glow:hsl(${g.h} 100% 68%)">${crest(g)}<img draggable="false" style="filter:${g.filter}" src="${asset(g.base)}" alt="${g.finish} ${g.name}"></span>`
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
const coin = '<i class="coin">ϟ</i>'
let page = 'Play',
  mode = new URLSearchParams(location.search).get('mode') === 'tidebreak' ? 3 : 0,
  cat = 'All',
  quality = 'All',
  onlyOwned = false,
  query = '',
  match = null,
  round = null,
  modal = '',
  cameraStream = null,
  requestId = 0
const modes = ['Drone Rush', 'Online Duel', 'Practice', 'Tidebreak']
const tideHelp = 'Link the shore, pier and underwater relays as Volt. Drag to look. Use WASD to move, Shift to sprint, Ctrl to walk and Space to jump or climb. Hold C to crouch or dive. Press C while sprinting to slide. E links relays and boards or leaves the skimmer. Hold Z to crawl. Q sends a survey pulse. F toggles the pulse blaster, hold X or right mouse to focus, V or left mouse to tag, R to recharge. G opens emotes, or press 1–8 at rest. On touch, use the left pad and the on-screen actions.'
function header() {
  return `<header><button class="brand" data-a="Play" aria-label="Bratatat home"><i></i>BRATATAT</button>
 <nav>${[Gamepad2, Boxes, Trophy]
   .map((shape, i) => {
     let label = ['Play', 'Armory', 'Ranks'][i]
     return `<button data-a="${label}" class="${page === label ? 'active' : ''}">${icon(shape)}${label}</button>`
   })
   .join('')}</nav>
 <div class="tools"><button class="wallet" data-a="wallet">${coin}${state.coins.toLocaleString('en-US')}</button>
 <button class="square audio" aria-label="Toggle sound" data-a="sound">${icon(state.sound ? Volume2 : VolumeX)}</button>
 <button class="square" aria-label="Settings" data-a="settings">${icon(Settings)}</button></div></header>`
}
function characterPicker() {
  const featured = `<button class="featured" data-a="character:0" aria-pressed="${state.character === roster[0]}">
    <i style="background-image:url('${asset('bratatat')}')"></i>${roster[0]}</button>`
  // The 5×4 portrait sheet excludes the featured hero.
  const sections = Object.entries(groups).map(([title, names]) => {
    const options = names.map((name) => {
      const id = roster.indexOf(name)
      const tile = id - 1
      return `<button data-a="character:${id}" aria-pressed="${name === state.character}">
        <i style="background-position:${tile % 5 * 25}% ${Math.floor(tile / 5) * 100 / 3}%"></i>${name}</button>`
    })
    return `<h3>${title}</h3><div>${options.join('')}</div>`
  })
  pop('roster', 'Choose character',
    `<div class="roster" style="--portraits:url('${asset('portraits')}')">${featured}${sections.join('')}</div>`)
}
function lobby() {
  const g = collection[state.gun],
    owned = state.owned
  let quick = owned.slice(0, 4)
  if (!quick.includes(g.id)) quick[3] = g.id
  return `<div class="lobby">
 <button class="profile" data-a="Ranks">${badge(rank())}<div><strong>${ranks[rank()]}</strong>${starRow()}<small>${state.rating.toLocaleString('en-US')} MMR</small></div>${icon(ChevronRight, 17)}</button>
 ${mode === 3 ? `<button class="place" data-a="settings">${icon(Waves, 19)}<span><small>3D GRAPHICS</small><strong>${presets[state.graphics]}</strong></span>${icon(Settings, 16)}</button>` : mode === 1 ? '' : `<button class="place" data-a="locations" aria-label="Choose arena">${icon(MapPin, 19)}<span><small>ARENA</small><strong>${state.camera ? 'Camera' : locations[state.scene][1]}</strong></span>${icon(ChevronDown, 16)}</button>`}
 ${mode === 0 ? `<button class="explore" data-a="explore">${icon(Waves, 19)} Tidebreak <b>3D</b></button>` : ''}
 <div class="display">
   <div class="turn-hint">
     ${mode === 3 ? `<button data-a="modes">Volt • Tidebreak${icon(ChevronDown, 16)}</button>` : `<button data-a="roster" aria-label="Choose character, ${state.character}">${state.character}${icon(ChevronDown, 16)}</button>`}
     <span>${icon(RotateCw, 16)} Drag to rotate</span>
   </div>
 </div>
 <button aria-label="Previous weapon" class="arrow prev" data-a="prev">${icon(ChevronLeft, 34)}</button>
 <button aria-label="Next weapon" class="arrow next" data-a="next">${icon(ChevronRight, 34)}</button>
 <div class="loadout"><div class="meta">${tierTag(g)} <span>${g.type}${g.finish ? ' • ' + g.finish : ''}</span></div>
 <h1>${g.name}</h1>
 <div class="slots">${quick.map((id) => `<button aria-label="Equip ${collection[id].name}" style="--t:${collection[id].color}" class="slot ${id === g.id ? 'selected' : ''}" data-a="equip:${id}">${weapon(collection[id])}</button>`).join('')}
 <button aria-label="View armory" class="all" data-a="Armory">${icon(LayoutGrid, 26)}</button></div></div>
 <div class="launch">
 <button class="selector" data-a="modes"><img src="${asset('drone')}" alt=""><div><small>${mode === 3 ? 'VOLT • THIRD PERSON' : mode === 1 ? '1V1 • ONLINE' : mode === 2 ? 'SOLO • UNRANKED' : 'SOLO • SURVIVAL'}</small><strong>${modes[mode]}</strong></div>${icon(ChevronDown)}</button>
 <button class="primary start" data-a="start">${icon(Play, 30)} Play</button></div>
 </div>`
}
function armory() {
  return `<section class="panel"><div class="heading"><h2>Armory</h2><span>${state.owned.length} / ${collection.length} owned</span></div>
 <div class="filters"><label>${icon(Search, 18)}<input placeholder="Search 7 models and 42 finishes" maxlength="35"></label>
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
  document.body.classList.toggle('reduced', !state.motion)
  document.body.classList.toggle('sub', page !== 'Play')
  main.innerHTML =
    header() +
    (page === 'Play' ? lobby() : page === 'Armory' ? armory() : ladder())
  if (page === 'Armory') {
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
    const display = $('.display')
    const gun = collection[state.gun]
    if (showCharacter(display, mode === 3 ? 'Volt' : state.character, gun)) return
    // Preserve the existing swipeable artwork on browsers without WebGL 2.
    display.innerHTML = `<div class="float">${weapon(gun, 'hero')}</div>`
    let x
    display.onpointerdown = (e) => {
      x = e.clientX
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    display.onpointerup = (e) => {
      if (Math.abs(e.clientX - x) > 45) act(x > e.clientX ? 'next' : 'prev')
    }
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
  if (modal === 'paused') {
    round?.resume()
  }
  if (modal === 'queue') disconnect()
  if (modal === 'camera' || modal === 'loading') requestId++
  modal = ''
  dialog.close()
}
function settings() {
  pop(
    'settings',
    'Settings',
    [
      ['sound', 'Sound effects', Volume2],
      ['motion', 'Motion effects', Flame],
      ['camera', 'Camera background', Camera],
    ]
      .map(
        ([key, title, ico]) =>
          `<button class="option" data-a="${key}" aria-pressed="${state[key]}">${icon(ico)}${title}<i class="switch"></i></button>`,
      )
      .join('') +
      `<label class="graphics">Tidebreak graphics<select aria-label="Tidebreak graphics">${presets.map((label, i) => `<option value="${i}" ${state.graphics === i ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
      <label class="volume">Volume<input type="range" min="0" max="100" value="${state.volume}"><span>${state.volume}%</span></label>${controlOptions(state)}<p>Camera mode overlays drones on your surroundings. Video stays on this device. Play seated with a clear view.</p>${document.fullscreenEnabled ? `<button class="secondary wide" data-a="fullscreen">${icon(document.fullscreenElement ? Minimize : Maximize)} Toggle fullscreen</button>` : ''}<button class="secondary wide" data-a="help">${icon(Info)} How to play</button>`,
  )
}
dialog.addEventListener('input', (e) => {
  if (e.target.dataset.option) {
    changeControl(e.target,state)
    save()
    return
  }
  if (e.target.type !== 'range') return
  state.volume = Number(e.target.value)
  e.target.nextElementSibling.textContent = state.volume + '%'
  volume()
  save()
})
dialog.addEventListener('change', (e) => {
  if (e.target.type === 'range') cue('tap')
  if (e.target.matches('.graphics select')) {
    state.graphics = Number(e.target.value)
    save()
    if (mode === 3 && page === 'Play') render()
  }
})
function equip(id) {
  if (!state.owned.includes(id)) return
  state.gun = id
  page = 'Play'
  save()
  close()
  render()
  tone(350, 0.15, 800)
}
function inspect(id) {
  const g = collection[id],
    owned = state.owned.includes(id)
  pop(
    'inspect',
    g.name,
    `<div class="meta">${tierTag(g)} ${g.type}</div>${weapon(g, 'preview')}<h3>${g.finish || 'Original'} finish</h3>
 <p>${['Balanced pulse stream', 'Rapid bursts', 'Steady pulse stream', 'Precision shots', 'Wide energy spread', 'Quick single shots', 'Heavy energy pulses'][g.base]} • ${[24, 32, 26, 10, 12, 16, 18][g.base]} charges</p>
 <button class="primary wide" data-a="${owned ? 'equip' : 'buy'}:${id}">${owned ? 'Equip' : 'Unlock & equip ' + coin + g.price}</button>`,
  )
}
function disconnect() {
  if (match) {
    match.onclose = match.onmessage = match.onerror = null
    match.close()
    match = null
  }
}
function stopCamera() {
  cameraStream?.getTracks().forEach((t) => t.stop())
  cameraStream = null
}
function home() {
  disconnect()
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
  pop(
    'lost',
    'Duel ended',
    `<p>${reason} Your rating is unchanged.</p><button class="primary wide" data-a="start">Find match</button><button class="secondary wide" data-a="home">Lobby</button>`,
  )
}
async function startExpedition() {
  const id = ++requestId
  pop(
    'loading',
    'Tidebreak',
    '<p>Loading Volt and the lagoon…</p><button class="secondary wide" data-a="close">Cancel</button>',
    false,
  )
  try {
    const { loadVolt, startTide } = await import('../tide/game.js')
    if (id !== requestId) return
    const model = await loadVolt()
    if (id !== requestId) return
    dialog.close()
    modal = ''
    $('.turntable canvas')?.remove()
    main.hidden = true
    round = startTide({
      root: $('#game'),
      model,
      state,
      icon,
      pause,
      cue,
      finish(time) {
        home()
        cue('win')
        pop(
          'relays',
          'Signal restored',
          `<p>Volt linked all three relays in ${time.toFixed(1)} seconds.</p><button class="primary wide" data-a="start">Play again</button><button class="secondary wide" data-a="home">Lobby</button>`,
        )
      },
    })
  } catch (error) {
    if (id !== requestId) return
    console.error(error)
    const root = $('#game')
    root.hidden = true
    root.className = ''
    root.replaceChildren()
    home()
    pop(
      'unavailable',
      'Tidebreak unavailable',
      '<p>Check that WebGL 2 is available and the game assets have loaded.</p><button class="primary wide" data-a="mode:0">Return to Drone Rush</button>',
    )
  }
}
async function start() {
  home()
  if (mode === 3) return startExpedition()
  if (state.camera) {
    const id = ++requestId
    pop(
      'camera',
      'Camera mode',
      '<p>Allow camera access to play over your surroundings.</p><button class="secondary wide" data-a="city">Use selected arena</button>',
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
      cameraStream = stream
    } catch {
      if (id !== requestId) return
    }
    dialog.close()
    modal = ''
    if (!cameraStream) toast('Camera unavailable • Using selected arena')
  }
  if (mode !== 1) return launch()
  if (window.brAssets || location.protocol === 'file:') {
    home()
    return pop(
      'local',
      'Online duel',
      '<p>This download supports Drone Rush, Practice and Tidebreak. Open the hosted game to play against another person.</p><button class="primary wide" data-a="mode:0">Select Drone Rush</button>',
    )
  }
  if (!navigator.onLine) return failed('Reconnect to play online.')
  pop(
    'queue',
    'Finding rival',
    `<div class="radar">${icon(Radio, 48)}</div><strong>Online Duel • ${state.rating} MMR</strong><p>Waiting for another player. Destroy the most drones in 45 seconds. Both players get the same targets and pulse speed.</p><button class="secondary wide" data-a="close">Cancel</button>`,
    false,
  )
  if (!publicOrigin) return failed('Set a secure game server to play online.')
  match = new WebSocket(new URL('/duel', websocketURL()))
  const socket = match
  match.onopen = async () => {
    try {
      const res = await fetch(endpoint('/api/transport'), { cache: 'no-store' })
      if (!res.ok) throw new Error('Session unavailable')
      const { key, expires, signature } = await res.json()
      if (socket === match && socket.readyState === WebSocket.OPEN)
        socket.send(JSON.stringify({ join: state.rating, protocol: 2, key, expires, signature }))
    } catch {
      if (socket === match) failed('Could not start a duel session.')
    }
  }
  match.onclose = () => failed('Connection lost.')
  match.onmessage = (e) => {
    const msg = JSON.parse(e.data)
    if (msg.upgrade) return failed('Reload this page for the new duel rules.')
    if (msg.left) return failed('Your rival left.')
    if (msg.seed !== undefined) launch(msg)
    if (msg.score !== undefined) round?.update(msg.score)
    if (msg.end) round?.end(msg)
  }
}
function launch(info = {}) {
  dialog.close()
  modal = ''
  $('.turntable canvas')?.remove()
  main.hidden = true
  round = arena({
    mode,
    info,
    gun: collection[state.gun],
    state,
    stream: cameraStream,
    location: locations[mode === 1 ? 4 : state.scene],
    cue,
    tone,
    icon,
    Pause,
    RotateCw,
    X,
    finish,
    pause,
    hit: (id) => {
      if (match?.readyState === 1) match.send(JSON.stringify({ hit: id }))
    },
  })
}
function pause() {
  if (!round || modal) return
  if (mode !== 1) round.pause()
  pop(
    mode === 1 ? 'leave' : 'paused',
    mode === 1 ? 'Leave duel?' : 'Paused',
    `<p>${mode === 3 ? tideHelp : mode === 1 ? 'The timer is still running. Leaving cancels the match.' : 'Tap or hold on a drone to fire. Press R or tap the charge counter to reload.'}</p><button class="primary wide" data-a="close">Resume</button><button class="secondary wide" data-a="home">Leave match</button>`,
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
  cleared,
}) {
  const previous = rank(),
    before = state.xp,
    duel = mode === 1,
    practice = mode === 2
  const result = duel ? Math.sign(mine - theirs) : 0
  const diff = duel
    ? Math.round(
        40 *
          ((result + 1) / 2 - 1 / (1 + 10 ** ((rival - state.rating) / 400))),
      )
    : 0
  const xp = practice
    ? 0
    : kills * 5 + (duel ? Math.max(result, 0) * 50 : cleared * 10)
  if (!practice && !duel) state.best = Math.max(state.best, wave)
  state.rating = Math.max(1, state.rating + diff)
  state.xp += xp
  state.coins += xp * 2
  if (result === 1) state.wins++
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
    practice
      ? 'Practice over'
      : duel
        ? result === 0
          ? 'Draw'
          : result > 0
            ? 'Victory'
            : 'Defeat'
        : 'Run complete',
    `
 <div class="summary">${badge(rank())}<div><strong>${rank() > previous ? 'Promoted to ' : ''}${ranks[rank()]}</strong>${starRow()}</div></div>
 <h3>${duel ? mine + ' vs ' + theirs : practice ? 'Practice' : 'Wave ' + wave + ' • ' + score + ' points'}</h3>
 <p>${kills} drone${kills === 1 ? '' : 's'} destroyed${duel ? ' • ' + (diff >= 0 ? '+' : '') + diff + ' MMR' : peakCombo ? ' • Best combo ×' + peakCombo : ''}</p>
 ${practice ? '' : `<div class="rewards">+${xp} XP <span>${coin} +${2 * xp}</span>${starCount ? '★ +' + starCount + ' star' + (starCount === 1 ? '' : 's') : ''}</div>`}
 <button class="primary wide" data-a="start">Play again</button><button class="secondary wide" data-a="home">Lobby</button>`,
  )
}
function act(action) {
  const [a, value] = action.split(':'),
    id = Number(value)
  if (a !== 'sound') cue(a === 'start' ? 'start' : 'tap')
  if (['Play', 'Armory', 'Ranks'].includes(a)) {
    page = a
    render()
    return
  }
  switch (a) {
    case 'next':
    case 'prev': {
      const arr = state.owned
      equip(
        arr[
          (arr.indexOf(state.gun) + (a === 'next' ? 1 : -1) + arr.length) %
            arr.length
        ],
      )
      break
    }
    case 'owned':
      onlyOwned = !onlyOwned
      render()
      break
    case 'inspect':
      inspect(id)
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
        `<h3>${coin} ${state.coins.toLocaleString('en-US')}</h3><p>Destroy drones for 10 coins each. Clear a Drone Rush wave for 20 extra coins or win a duel for 100 extra. Spend coins on permanent finishes in the armory.</p><button class="primary wide" data-a="shop">Open armory</button>`,
      )
      break
    case 'shop':
      close()
      page = 'Armory'
      render()
      break
    case 'settings':
      settings()
      break
    case 'help':
      pop(
        'help',
        'How to play',
        `<h3>Tidebreak</h3><p>${tideHelp}</p><h3>Drone Rush</h3><p>Tap or hold on drones to fire. On desktop, move to aim and click or hold Space. Reload with R or the charge counter. Move with WASD or arrows, sprint with Shift and jump with J. On touch, drag the pad and tap the jump button.</p><p>Destroy drones before their rings fill. Each escape costs a shield in Drone Rush. Chain quick hits for up to 5× points. Green drones restore a heart. Blue shields absorb extra hits. Watch for a boss every fifth wave.</p><p>Earn 5 XP per drone, 10 per cleared wave and 50 per duel win. Practice is unranked.</p><button class="secondary wide" data-a="settings">Back to settings</button>`,
      )
      break
    case 'sound':
    case 'motion':
    case 'camera':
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
    case 'roster':
      characterPicker()
      break
    case 'character':
      state.character = roster[id]
      save()
      close()
      render()
      $('[data-a=roster]')?.focus({ preventScroll: true })
      break
    case 'locations':
      locationPicker()
      break
    case 'scene':
      state.camera = id === 5
      if (!state.camera) state.scene = id
      save()
      close()
      render()
      break
    case 'battlefields':
      return openLobby()
    case 'modes':
      pop(
        'modes',
        'Game mode',
        modes
          .map(
            (name, i) =>
              `<button class="option mode ${mode === i ? 'on' : ''}" data-a="mode:${i}">${icon([Crosshair, Swords, Shield, Waves][i], 27)}<div><strong>${name}</strong><small>${['Solo • Survive endless waves', 'Online • 45-second live duel', 'Solo • Unlimited shields, no rewards', '3D • Explore the lagoon as Volt'][i]}</small></div>${mode === i ? icon(Check) : ''}</button>`,
          )
          .join('') + `<button class="option mode" data-a="battlefields">${icon(Gamepad2, 27)}<div><strong>Main lobby</strong><small>City, Camera Party & squad battles</small></div></button>`,
      )
      break
    case 'mode':
      mode = id
      close()
      render()
      break
    case 'city':
      requestId++
      state.camera = false
      save()
      start()
      break
    case 'explore':
      mode = 3
      start()
      break
    case 'start':
      start()
      break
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
  if (page === 'Play' && ['ArrowLeft', 'ArrowRight'].includes(e.key))
    act(e.key === 'ArrowLeft' ? 'prev' : 'next')
})
window.addEventListener('pagehide', () => {
  if (round || cameraStream || match) home()
  requestId++
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && round && mode !== 1 && !modal) pause()
})
$('#particles').innerHTML = Array.from(
  { length: 35 },
  () =>
    `<i style="left:${Math.random() * 100}%;animation-delay:-${Math.random() * 12}s;animation-duration:${6 + Math.random() * 7}s"></i>`,
).join('')
if (mode === 3) start()
else render()
if (
  !window.brAssets &&
  location.protocol !== 'file:' &&
  'serviceWorker' in navigator
)
  navigator.serviceWorker
    .register('/sw.js')
    .catch(() => toast('Offline cache unavailable'))
