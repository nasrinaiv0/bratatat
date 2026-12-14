// Run after tests/world/uhd.py. Record original pixel dimensions and hashes,
// including the game clock, to match the download to its capture settings.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile,readdir} from 'node:fs/promises'
import sharp from 'sharp'

const dir='artifacts/uhd/'
const images=(await readdir(dir)).filter(s=>s.endsWith('.png')).sort()
assert.equal(images.length,12)
const captures=[]
for(const file of images){
  const raw=await readFile(dir+file)
  const data=JSON.parse(await readFile(dir+file.replace(/\.png$/,'.json')))
  const image=sharp(raw,{failOn:'warning'})
  const {width,height}=await image.metadata()
  assert.deepEqual([width,height],[3840,2160],file)
  assert.deepEqual(data.size,[width,height],file)
  const {channels}=await image.stats()
  assert.ok(channels.slice(0,3).every(c=>c.stdev>6),'Insufficient pixel variation in '+file)
  if(file.startsWith('prism-'))assert.ok(data.film===1&&data.screens===6,file)
  if(data.titan)assert.ok(data.stage==='combat'&&data.stats.titan>0,file)
  captures.push({file,width,height,sha256:createHash('sha256').update(raw).digest('hex'),
    matchMs:data.t,stage:data.stage??null,titan:data.titan??false,triangles:data.triangles,reflectionFrames:data.reflectionFrames})
}
assert.equal(captures.filter(c=>c.titan).length,2)
assert.equal(captures.filter(c=>c.stage==='destroyed').length,2)
console.log(JSON.stringify({renderer:'Three.js WebGL 2',quality:'Cinematic',captures},null,2))
