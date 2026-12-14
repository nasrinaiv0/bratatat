import test from 'node:test'
import assert from 'node:assert/strict'
import {districts,blocked,hiddenByBlock,spawnAt} from '../../districts.js'
import {insideShop,tryWalk} from '../../src/physics/urban.js'
import {createGame,createPilot,stats,step} from '../../rules.js'
import {move} from '../../movement.js'
import {nearbyTerminal,checkVisit,supplies} from '../../src/shops/patrol.js'
import {initialize,sessionZone,fracture} from '../../src/missions/scenario.js'

const local=(shop,x,z)=>({
 x:shop.at[0]+x*Math.cos(shop.angle)-z*Math.sin(shop.angle),
 z:shop.at[1]+z*Math.cos(shop.angle)+x*Math.sin(shop.angle)
})
const near=(a,b,r=.132)=>assert.ok(Math.abs(a-b)<r,`${a} not within ${r} of ${b}`)
function walk(p,zone,shop,x,z,pace=1){
 const to=local(shop,x,z)
 for(let n=0;n<420;n++){
   const dx=to.x-p.x,dz=to.z-p.z,d=Math.hypot(dx,dz)
   if(d<=.081)return
   const c=Math.cos(p.yaw),s=Math.sin(p.yaw)
   move(p,{side:(dx*c-dz*s)/d,fwd:(dz*c+dx*s)/d,run:pace===2},16,zone,16*n)
 }
 assert.fail(`Blocked going to ${x}, ${z} near ${shop.name} from ${p.x.toFixed(2)}, ${p.z.toFixed(2)}, h${p.base}`)
}
const zones=Object.values(districts).filter(z=>z.urban)
assert.ok(zones.length>0)
for(const zone of zones){
 const {urban}=zone
 test(zone.area+' has collision and readable, independent streets',()=>{
  assert.equal(urban.shops.length,4)
  assert.ok(urban.walls.length>140)
  for(const shop of urban.shops)assert.ok(urban.signs.some(s=>s[0]===shop.name))
  assert.equal(urban.signs.filter(s=>s[0]==='30').length,4)
  assert.ok(urban.water.length)
  for(let i=0;i<4;i++){
    const p=spawnAt(zone,i,i%2)
    assert.equal(blocked(zone,p.x,p.z,.75),false)
  }
  for(const dock of urban.docks)assert.ok(blocked(zone,...dock.slice(0,2)))
 })
 for(const shop of urban.shops){
  test(zone.area+' / '+shop.name+' door, walls, stock and counter',()=>{
   const p=createPilot(0,0)
   const game=createGame('patrol',[p],zone.id,{density:0})
   Object.assign(p,local(shop,0,-11.7),{yaw:-shop.angle})
   assert.ok(!blocked(zone,p.x,p.z))
   const inside=local(shop,0,-2)
   assert.equal(hiddenByBlock(zone,p,inside),false)
   assert.ok(hiddenByBlock(zone,local(shop,4,-8),local(shop,4,-2)))
   assert.ok(hiddenByBlock(zone,{...inside,y:0},{...inside,y:6}))
   assert.ok(!tryWalk(zone,p,...Object.values(local(shop,4,-6))))
   walk(p,zone,shop,0,-1.65,2)
   assert.equal(insideShop(zone,p.x,p.z),shop)
   assert.equal(nearbyTerminal(zone,p),shop)
   p.ammo=p.hp=1;p.ready=p.skillReady=50000
   assert.ok(supplies(game,p,shop,id=>stats(id).capacity))
   assert.ok(!supplies(game,p,shop,id=>stats(id).capacity),'cooldown')
   assert.equal(supplies({...game,length:50000},p,shop,id=>stats(id).capacity),false)
   if(shop.type==='supply')assert.equal(p.ammo,stats(p.gun).capacity)
   if(shop.type==='armor')assert.equal(p.hp,p.max)
   if(shop.type==='mini')assert.equal(p.ready,0)
   if(shop.type==='cafe')assert.equal(p.skillReady,0)
   assert.equal(checkVisit(game,zone,p,shop).count,1)
   assert.equal(checkVisit(game,zone,p,shop).count,1)
   walk(p,zone,shop,0,-10.7)
   assert.ok(!insideShop(zone,p.x,p.z))
   assert.ok(!nearbyTerminal(zone,p))
  })
  if(shop.roof)test(zone.area+' / '+shop.name+' climbs stairs, crosses roof and descends',()=>{
   const p=createPilot(0,0)
   const game=createGame('patrol',[p],zone.id,{density:0})
   Object.assign(p,local(shop,-7.6,7.42),{yaw:-shop.angle})
   walk(p,zone,shop,4.78,7.42)
   near(p.base,4.5)
   walk(p,zone,shop,4.78,3.64)
   near(p.base,4.5)
   walk(p,zone,shop,0,0)
   assert.ok(checkVisit(game,zone,p).visit.roof)
   assert.equal(nearbyTerminal(zone,p),undefined)
   walk(p,zone,shop,4.78,3.64)
   walk(p,zone,shop,4.78,7.42)
   walk(p,zone,shop,-7.6,7.42)
   near(p.base,.144)
   assert.ok(p.grounded)
  })
 }
 test(zone.area+' mission cover, damage, recovery and independent sessions',()=>{
   const g=createGame('patrol',undefined,zone.id,{density:0,stage:'combat'})
   const next=sessionZone(zone,g)
   assert.ok(next.cover.length>=10)
   const barricade=next.cover.find(o=>o.kind==='divider')
   assert.ok(barricade)
   assert.ok(!blocked(zone,barricade.x,barricade.z))
   assert.ok(blocked(next,barricade.x,barricade.z))
   const events=[]
   fracture(g,next,barricade,3,(_,name)=>events.push(name))
   assert.ok(events.includes('break'))
   assert.ok(!blocked(sessionZone(zone,g),barricade.x,barricade.z))
   initialize(g,zone,{stage:'destroyed',density:2})
   assert.ok(g.flow.cars.some(v=>v.damaged))
   step(g,400)
   assert.ok(g.flow.cars.filter(v=>v.damaged).every(v=>v.v===0))
   initialize(g,zone,{stage:'recovery'})
   assert.equal(g.flow.stage,'recovery')
   initialize(g,zone,{stage:'normal'})
   assert.strictEqual(sessionZone(zone,g),zone)
   assert.ok(!g.flow.cars.some(v=>v.damaged))
 })
}
