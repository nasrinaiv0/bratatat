// Pilot identity is shared with the server. Styles never alter a pilot's stats.
export const cast=[
 {name:'Volt Cat',role:'Striker',species:'cat',agility:83,strength:75,focus:87,link:78,
  skill:'Overdrive',short:'Boost',effect:'Move 40% faster and instantly refill ammo for a quick push.',duration:4200,cooldown:19500},
 {name:'Kidlat',role:'Scout',species:'fox',agility:98,strength:61,focus:76,link:90,
  skill:'Slipstream',short:'Dash',effect:'Sprint at double speed and gain a short shield for 1.6 seconds.',duration:1600,cooldown:17200},
 {name:'Bantay',role:'Guardian',species:'bear',agility:65,strength:98,focus:68,link:85,
  skill:'Bastion',short:'Guard',effect:'Shield yourself and nearby teammates from incoming damage for 3 seconds.',duration:3000,cooldown:24200},
 {name:'Tala',role:'Medic',species:'bunny',agility:80,strength:70,focus:92,link:82,
  skill:'Daybreak',short:'Heal',effect:'Restore 45 HP to your team or one shield in solo play.',duration:1100,cooldown:23400},
]
export const outfits=['Circuit','Street','Vanguard','Flight']
export const dyes=[
 {name:'Ultraviolet',base:'#7b42fb',trim:'#8cff32',shell:'#eae9ff'},
 {name:'Lagoon',base:'#0364a9',trim:'#32fbff',shell:'#dcf3ff'},
 {name:'Cherry',base:'#da2065',trim:'#ffabce',shell:'#fff0f4'},
 {name:'Solar',base:'#ff8c19',trim:'#fff454',shell:'#fff0c9'},
 {name:'Jade',base:'#00a97e',trim:'#9dff64',shell:'#eaffe6'},
 {name:'Ash',base:'#57586b',trim:'#e8ebff',shell:'#c2c6d4'},
 {name:'Midnight',base:'#222032',trim:'#fc334e',shell:'#404059'},
 {name:'Orchid',base:'#ac3fda',trim:'#40f3ef',shell:'#ffeaff'},
]
export const extras=['Visor','Headphones','Scarf','Jetpack']
export const aircraft=['Sunray','Nimbus']
const valid=(n,len)=>Number.isInteger(n)&&n>=0&&n<len?n:0
export function lookOf(style){
 return {
   hero:valid(style?.hero,cast.length),suit:valid(style?.suit,outfits.length),
   dye:valid(style?.dye,dyes.length),extra:valid(style?.extra,extras.length),
   vehicle:valid(style?.vehicle,4),ride:valid(style?.ride,aircraft.length)
 }
}
export const pilotStats=look=>cast[look?.hero]||cast[0]
export const healthOf=look=>75+pilotStats(look).strength
export const paceOf=look=>4.25+pilotStats(look).agility*.05
export const focusOf=look=>1.28-pilotStats(look).focus*.0032
export const linkOf=look=>Math.round(26000*(1.235-pilotStats(look).link*.003))

