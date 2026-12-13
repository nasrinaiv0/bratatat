import {volumeGrid} from '../physics/urban.js'
import {startTraffic,hitsVehicle} from '../traffic/flow.js'

export const stages=Object.freeze({
 normal:'Normal city',evacuation:'Evacuation',combat:'Active combat',destroyed:'Heavy damage',recovery:'Aftermath'
})
export const cityTitle=zone=>zone?.urban?zone.city==='bgc'?'Omega City Assault':'Titan Invasion':'Titan Hunt'
export function stageFor(g){
 if(Object.hasOwn(stages,g.stage))return g.stage
 if(g.victory)return 'recovery'
 if(g.titan)return g.t<2200?'evacuation':g.drones[0]?.phase===3?'destroyed':'combat'
 return ({duel:'combat',squad:'combat'})[g.type]||'normal'
}
const layouts=new WeakMap()
function props(zone,stage){
 // These are civilian disaster relief modules in a fictional district.
 // Keep the center and both spawn points clear for every mission state.
 const boundary=[]
 if(!zone?.urban||stage==='normal')return boundary
 const [w,h]=zone.urban.widths.map(n=>n/2)
 const item=(kind,x,z,width,depth,top,angle=0)=>{
  const id=boundary.length
  boundary.push({kind,x,z,width,depth,top,id,angle})
 }
 for(const k of [-1,1]){
   item('beacon',k*(w+1.26),k*15.3,.88,.88,1.69)
   item('crate',k*29.85,-k*(h+1.21),1.74,1.33,1.45)
 }
 if(stage==='evacuation')return boundary
 for(const k of [-1,1]){
   item('divider',k*4.47,k*13.34,3.26,.89,1.19)
   item('divider',k*15.15,-k*3.97,.89,3.26,1.19,Math.PI/2)
   item('bags',-k*(w-.85),k*29.28,1.22,3.55,1.16,Math.PI/2)
   item('crate',-k*27.4,-k*(h-1.46),1.74,1.33,1.45)
   item('crate',k*31.4,k*(h-1.21),1.74,1.33,1.45)
   if(stage==='destroyed'||stage==='recovery')item('wreck',k*33.7,-k*2.67,4.36,1.94,1.58,Math.PI/2)
 }
 return boundary
}
// Never mutate the source geometry. Several rooms in one Node process can
// run different phases of the same district at once. Small bounded cache of
// collision variants shared with prediction and line-of-sight tests.
export function sessionZone(zone,g){
 const flow=g.flow
 if(!zone?.urban||!flow||!flow.stage||flow.stage==='normal')return zone
 if(!layouts.has(zone))layouts.set(zone,new Map())
 const variants=layouts.get(zone)
 const k=flow.stage+'-'+(flow.broken||0)
 if(variants.has(k))return variants.get(k)
 const objects=props(zone,flow.stage)
 const cover=objects.filter(v=>!(flow.broken&(1<<v.id)))
 const walls=zone.urban.walls.concat(cover.map(a=>[a.x,a.z,a.width,a.depth,0,a.top]))
 const view={...zone,grid:volumeGrid({walls}),objects,cover}
 if(variants.size>=12)variants.delete(variants.keys().next().value)
 variants.set(k,view)
 return view
}
export function changeStage(g,zone,phase){
 if(!g.flow||!zone?.urban||g.flow.stage===phase)return
 const flow=g.flow
 flow.stage=phase;flow.broken=0
 const actors=[...g.players,...(g.vehicles||[]),...g.drones]
 for(const item of props(zone,phase)){
   // A switch made in the pause menu must not trap a player, Titan or car.
   if(actors.some(p=>Math.abs(p.x-item.x)<item.width/2+(p.kind==='titan'?3:1.14)&&Math.abs(p.z-item.z)<item.depth/2+(p.kind==='titan'?3:1.14))||
      hitsVehicle(flow,item.x,item.z,Math.max(item.width,item.depth)*.5))flow.broken|=1<<item.id
 }
 for(const v of flow.cars){
   v.damaged=['destroyed','recovery'].includes(phase)&&v.id%4===1
   if(v.damaged) v.v=0
 }
}
export function initialize(g,zone,options={}){
 if(!zone?.urban){g.flow=null;return}
 const stage=Object.hasOwn(stages,options.stage)?options.stage:'auto'
 g.stage=stage
 const n=Math.max(0,Math.min(3,Math.trunc(options.density??g.density??2)))
 g.density=Number.isFinite(n)?n:2
 const density=g.titan?0:g.density
 if(!g.flow||g.flow.district!==zone.id||g.flow.density!==density){
  g.flow={...startTraffic(zone,density),district:zone.id,density,time:g.t}
  g.flow.cars=g.flow.cars.filter(car=>![...g.players,...(g.vehicles||[])].some(p=>Math.hypot(car.x-p.x,car.z-p.z)<5.5))
 }
 changeStage(g,zone,stageFor(g))
}
export function fracture(g,zone,center,radius,emit){
 if(!zone?.cover?.length)return
 for(const item of zone.cover){
   if(item.kind==='wreck'||Math.hypot(item.x-center.x,item.z-center.z)>radius||g.flow.broken&(1<<item.id))continue
   g.flow.broken|=1<<item.id
   emit(g,'break',{x:item.x,z:item.z,y:item.top*.66-1.72})
 }
}
