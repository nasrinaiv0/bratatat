// One continuous controller run. No reset, teleport, scoring shortcuts or forced poses.
import assert from 'node:assert/strict'
import { PerspectiveCamera, Scene, Vector3 } from 'three'
import { loadRig } from '../tools/blender/motion.mjs'
import { createArcade } from '../tide/arcade.js'
import { createCoast } from '../tide/coast.js'
import { follow } from '../tide/controls.js'
import { expedition } from '../tide/expedition.js'
import { createPlayer } from '../tide/player.js'
import { createWater } from '../tide/water.js'

const scene = new Scene(), model = loadRig()
const camera = new PerspectiveCamera(53,16/9,.065,260)
const coast = createCoast(scene,0)
const water = createWater(scene,null,camera,coast.ground,0)
const task = expedition(scene,water,coast,()=>{})
const game = createArcade(scene,model,camera,coast,water,()=>{})
const player = createPlayer(model,coast.ground,coast.boxes)
const followPlayer = follow(camera,coast.ground,coast.boxes)
const sun = new Vector3(-.5,.55,-.73).normalize()
scene.add(model)
const history = new Set(), p = player.position
let time = 0, last = p.clone(), wading = false
const state = () => [player.state,...p.toArray().map(n=>n.toFixed(2)),task.prompt,task.index].join(' ')
function step(n,controls = {}) {
  for (let tick=0; tick<n; tick++) {
    const input = { x:0, z:0, yaw:Math.PI, pitch:.21, range:3.55, ...controls }
    const dt = 1/60
    time += dt
    game.prepare(input,player)
    task.update(dt,time,player,input)
    game.update(dt,time,player,task,input)
    followPlayer(player,input,dt,task.riding)
    water.update(dt,time,player,0,sun,1)
    history.add(player.state)
    if (player.grounded && p.y < -.25) wading = true
    assert.ok(last.distanceTo(p)<.25,'discontinuity '+state())
    last.copy(p)
    model.traverse(o => {
      if (o.isBone) assert.ok(o.position.toArray().every(Number.isFinite) &&
        Math.abs(o.quaternion.length()-1)<.001,o.name)
    })
  }
}
function travel(x,z,extra={}) {
  for (let i=0;i<900;i++) {
    const distance = Math.hypot(x-p.x,z-p.z)
    if (distance<.14) return
    const norm = Math.max(.84,distance)
    step(1,{x:(x-p.x)/norm,z:(z-p.z)/norm,...extra})
  }
  assert.fail('Unreachable '+[x,z]+' at '+state())
}

step(30)
assert.equal(player.state,'idle')
step(21,{walk:true,z:-1})
step(21,{walk:true,z:1})
assert.ok(Math.cos(player.yaw) > .85)
travel(-5.5,9.8)
step(12)
const sprint = {z:-1,sprint:true}
for (let i=0;i<60 && p.z>8.36;i++) step(1,sprint)
assert.equal(player.state,'sprint')
step(1,{...sprint,jump:true})
step(35,sprint)
step(35)
assert.ok(p.z<5.68 && player.grounded,state())
travel(-2.2,4.56)
step(20)
step(18,{crouch:true})
step(30,{prone:true})
assert.equal(player.state,'prone',state())
step(18,{prone:true,z:1})
travel(-5.5,5.56)
step(1,{jump:true,z:1})
assert.equal(player.state,'vault',state())
step(55)
assert.ok(p.z>7)
step(1,{equip:true})
step(12,{aim:true})
step(18,{aim:true,trigger:true})
assert.ok(game.charge<12)
const grip = model.getObjectByName('HandR').getWorldPosition(new Vector3())
const prop = model.getObjectByName('Pulse')
assert.ok(prop.visible && prop.getWorldPosition(new Vector3()).distanceTo(grip)<.001)
step(1,{reload:true})
step(63)
assert.equal(game.charge,12)
step(1,{equip:true})
for (const emote of ['Taunt','Victory']) {
  step(1,{emote})
  step(36)
  assert.equal(game.emote,emote)
}
travel(0,3.25)
step(1,{interact:true})
assert.equal(task.index,1)
travel(7,6.1)
travel(7,-9.7)
step(1,{interact:true})
assert.equal(task.index,2)
travel(6.97,-7)
travel(3.82,-5.8)
step(1,{interact:true})
step(35)
assert.equal(player.state,'ride',state())
step(60,{z:-1})
assert.ok(p.z < -9)
step(1,{interact:true})
step(36)
assert.ok(!task.riding && player.swimming,state())
travel(0,4,{sprint:true})
step(30)
assert.equal(player.state,'idle')
assert.ok(wading)
const ocean = scene.children.find(c=>c.material?.name === 'Tropical lagoon')
assert.ok(ocean.material.uniforms.impulses.value.some(hit=>hit.w>0))
step(1,{pulse:true})
travel(-2.5,1.7)
travel(-6,-10.5,{sprint:true})
step(95,{crouch:true})
step(1,{crouch:true,interact:true})
assert.ok(task.done,state())
for (const name of ['idle','walk','run','sprint','jump','fall','land','crouch',
  'prone','crawl','vault','mount','ride','dismount','swim','dive']) assert.ok(history.has(name),name)
console.log('Continuous Volt circuit:', [...history].join(', '), 'in',time.toFixed(2),'simulation seconds')
water.dispose()
