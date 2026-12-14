// Validate the actual delivered bytes. Unzip is only required for --android.
import {readFile,readdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'

const flags=new Set(process.argv.slice(2))
const sha=b=>createHash('sha256').update(b).digest('hex')
const root='public/world/'
const paths=(await readdir(root,{recursive:true})).filter(name=>/\.(glb|webp|mp4)$/.test(name)).sort()
const embedded=(await readFile('Bratatat.html','utf8')).match(/window\.brWorld=(\{.*?\});window\.brAssets=/)
assert.ok(embedded,'The portable build is missing its world manifest')
const payload=JSON.parse(embedded[1])
assert.deepEqual(Object.keys(payload).sort(),paths)
const sw=await readFile('dist/sw.js','utf8')
const dirs=['dist']
const archives=[]
if(flags.has('--native'))dirs.push('ios/App/App/public','android/app/src/main/assets/public')
if(flags.has('--android')){
  archives.push(['android/app/build/outputs/apk/debug/app-debug.apk','assets/public/'],
                ['android/app/build/outputs/bundle/release/app-release.aab','base/assets/public/'])
}
const report={files:paths.length,bytes:0,destinations:['portable','precache',...dirs,...archives.map(a=>a[0])],assets:{}}
for(const folder of ['shared','davao','bgc']){
 const models=JSON.parse(await readFile('docs/assets/'+folder+'.json'))
 for(const {path,bytes} of models){
   assert.ok(paths.includes(folder+'/'+path),path)
   assert.equal((await readFile(root+folder+'/'+path)).length,bytes,path)
 }
}
for(const file of paths){
 const source=await readFile(root+file)
 const digest=sha(source)
 report.assets[file]=digest
 report.bytes+=source.length
 assert.ok(sw.includes(JSON.stringify('/world/'+file)),file+' missing from service worker install')
 assert.equal(sha(Buffer.from(payload[file],'base64')),digest,'portable '+file)
 for(const dir of dirs){
   const location=dir+'/world/'+file
   assert.equal(sha(await readFile(location)),digest,location)
 }
 for(const [archive,prefix] of archives){
   const content=execFileSync('unzip',['-p',archive,prefix+'world/'+file],{maxBuffer:source.length+4096})
   assert.equal(sha(content),digest,archive+' '+file)
 }
}
console.log(JSON.stringify(report,null,2))
