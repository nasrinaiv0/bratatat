import fs from 'node:fs'
fs.cpSync('maps','dist/maps',{recursive:true})
const files = fs
  .readdirSync('dist', { recursive: true })
  .filter((f) => fs.statSync('dist/' + f).isFile())
  .map((f) => '/' + f)
fs.writeFileSync(
  'dist/sw.js',
  `
const key='bratatat-${Date.now()}';
self.oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(${JSON.stringify(['/', ...files])})).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('bratatat-')&&k!==key).map(k=>caches.delete(k)))).then(()=>clients.claim()))
self.onfetch=e=>{if(e.request.method==='GET') e.respondWith(caches.open(key).then(c=>c.match(e.request,{ignoreSearch:true})).then(hit=>hit||fetch(e.request)))}
`,
)
