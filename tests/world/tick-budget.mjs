// Headroom check for the shared Node simulation. Excludes transport, cloning,
// JSON, compression, render work and persistence. Run in an isolated process.
import assert from 'node:assert/strict'
import {handle,memoryStore} from '../../rooms.js'
const clock=Date.now
let now=clock()
const store=memoryStore(),rooms=[]
const timings=[]
try{
 Date.now=()=>now
 for(let i=0;i<10;i++){
   const owner=crypto.randomUUID()
   const {room}=await handle(store,{key:owner,op:'create',district:'prism',teamSize:5})
   const {game}=await handle(store,{key:owner,op:'start',room})
   assert.equal(game.players.length,10)
   rooms.push(room)
 }
 for(let i=0;i<440;i++){
   now+=25
   const t=performance.now()
   store.tick(now)
   const ms=performance.now()-t
   if(i>=160)timings.push(ms)
 }
 for(const room of rooms){
   const g=store.read(room).game
   assert.equal(g.t,7700)
   assert(g.players.some(p=>p.shots>0))
 }
}finally{Date.now=clock}
timings.sort((a,b)=>a-b)
const percentile=q=>Number(timings[Math.floor(q*(timings.length-1))].toFixed(3))
console.log(JSON.stringify({node:process.version,scene:'Ninth Grove',simulationOnly:true,
 rooms:rooms.length,seatsPerRoom:10,cpuPilotsPerRoom:9,measuredTicks:timings.length,
 budgetMs:25,medianMs:percentile(.5),p95Ms:percentile(.95),maxMs:percentile(1),
 ticksOverBudget:timings.filter(t=>t>25).length},null,2))
