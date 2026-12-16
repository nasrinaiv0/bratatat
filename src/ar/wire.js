// The first room snapshot contains every station, immutable piece of kit
// and supply transform. Inputs opt in to smaller independent updates once
// that baseline is installed. A new connection can always request a full
// snapshot. Never trust a client-supplied game state or delta.
export const cameraProtocol=1
const fixed=new Set(['grounded','base','lift','vy','duck','stride','gait','slideEnd','slideReady','crouch',
 'id','team','look','drone','name','bot','max','maxArmor','core','size','home','vehicle'])
const playerFields=['x','y','z','yaw','pitch','hp','armor','shield','revive','skillUntil','skillReady','gun','mods',
 'reserve','reserveMods','stowed','ammo','capacity','charge','packs','switchAt','flight','ready','nextZap',
 'nextShot','droneRank','score','kills','recon','streak','best','lastHit','shots','hits','damagedAt','repairAt','left','wing']
const fixedGame=['type','titan','district','length','density','flow','vehicles','reconEnabled','flightReady']
const columns=new Set(playerFields)
export function compactCamera(snap){
 const {game,roster,...meta}=snap
 const {supplies,players,...frame}=game
 for(const key of fixedGame)delete frame[key]
 const rates=[]
 for(const item of supplies)if(item.ready>0)rates.push(item.id,item.ready)
 // Fields absent on the initial frame (e.g. the drone) are reset on every
 // input too. Optional or future state is carried without a codec change.
 const rows=players.map(p=>{
   const row=playerFields.map(k=>p[k])
   while(row.at(-1)===undefined&&row.length)row.pop()
   const extra={}
   for(const k in p)if(!fixed.has(k)&&!columns.has(k))extra[k]=p[k]
   if(Object.keys(extra).length)row[playerFields.length]=extra
   return row
 })
 const seats=roster.map(m=>[m.id,+m.ready])
 return {...meta,codec:cameraProtocol,frame,rates,rows,seats}
}
export function expandCamera(snap,baseline){
 if(snap.codec!==cameraProtocol||!baseline?.game?.ar||snap.room!==baseline.room)
  throw Error('Missing camera baseline')
 const {frame,rates,rows,seats,codec,...meta}=snap
 const {game,roster}=baseline
 const players=rows.map((row,i)=>{
   const p={}
   for(const k of fixed)p[k]=game.players[i][k]
   for(let j=0;j<row.length&&j<playerFields.length;j++)if(row[j]!=null)p[playerFields[j]]=row[j]
   return Object.assign(p,row[playerFields.length])
 })
 const supplies=game.supplies.map(item=>({...item,ready:0}))
 for(let i=0;i<rates.length;i+=2)supplies[rates[i]].ready=rates[i+1]
 const state={...frame,players,supplies}
 for(const key of fixedGame)if(key in game)state[key]=game[key]
 return {...meta,roster:seats.map(([id,ready])=>({...roster.find(m=>m.id===id),ready:!!ready})),game:state}
}
