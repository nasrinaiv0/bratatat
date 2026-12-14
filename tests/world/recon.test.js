import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,createPilot,step,scanLength,deploy} from '../../rules.js'

function game(type='duel'){
 return createGame(type,[createPilot(0,0),createPilot(1,1)])
}

// Resolve a real collision on the next server tick, independently of frame rate.
function finish(g,from=0,type='pulse'){
 const target=g.players[1-from]
 Object.assign(target,{hp:1,armor:0,revive:0,shield:0})
 g.bolts.push({id:++g.serial,type,from,team:from,born:g.t,x:target.x-1,z:target.z,y:target.y,
  vx:.07,vy:0,vz:0,radius:.25,damage:20})
 step(g,25)
 assert.equal(target.hp,0)
}

test('every three direct eliminations in one life earn a scan for just that team',()=>{
 const g=game()
 for(let i=1;i<=6;i++){
  finish(g)
  assert.equal(g.players[0].recon,i%3)
  assert.equal(g.scan[1],0)
  if(i<3)assert.equal(g.scan[0],0)
  if(i%3===0)assert.equal(g.scan[0],g.t+scanLength)
 }
 assert.equal(g.events.filter(e=>e.type==='recon').length,2)
 const hit=g.events.find(e=>e.type==='burst')
 assert.equal(hit.bearing,-Math.PI/2)
})

test('companion finishes do not charge recon and a respawn clears progress',()=>{
 const g=game()
 finish(g)
 finish(g,0,'wing')
 assert.equal(g.players[0].recon,1)
 g.players[1].hp=100
 finish(g,1)
 step(g,2400)
 assert.ok(g.players[0].hp>0)
 assert.equal(g.players[0].recon,0)
 assert.deepEqual(g.scan,[0,0])
})

test('recon and drone deployment never shorten an active scout scan',()=>{
 const g=game()
 g.scan[0]=9000
 finish(g);finish(g);finish(g)
 assert.equal(g.scan[0],9000)
 deploy(g,g.players[0])
 assert.equal(g.scan[0],9000)
})

test('incoming practice cues use the virtual pulse direction and leave shields intact',()=>{
 const g=createGame('practice')
 const p=g.players[0],before=p.hp
 g.bolts.push({id:1,type:'enemy',born:0,x:p.x,y:p.y,z:p.z+1,vx:0,vy:0,vz:-.08,radius:.25,damage:1})
 step(g,25)
 const hurt=g.events.find(e=>e.type==='wound')
 assert.ok(hurt)
 assert.equal(Math.abs(hurt.bearing),0)
 assert.equal(before,p.hp)
})

test('camera sessions never issue streak scans',()=>{
 assert.equal(createGame('solo',undefined,'',{liveCamera:true}).reconEnabled,false)
 assert.equal(game('camera').reconEnabled,false)
 const g=game('party')
 for(let i=0;i<3;i++){
  Object.assign(g.players[1],{hp:1,armor:0,revive:0,shield:0})
  g.players[0].input={rayX:0,rayY:0,tap:true,off:0,up:0}
  step(g,300)
 }
 assert.equal(g.players[0].kills,3)
 assert.equal(g.players[0].recon,0)
 assert.equal(g.scan[0],0)
 assert.ok(!g.events.some(e=>e.type==='recon'))
})
