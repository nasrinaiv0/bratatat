import fs from 'node:fs'
import {build} from 'vite'
const types={glb:'model/gltf-binary',json:'application/json',md:'text/plain',js:'text/javascript',css:'text/css',html:'text/html',txt:'text/plain',woff:'font/woff',woff2:'font/woff2',png:'image/png',webp:'image/webp',webmanifest:'application/manifest+json'}
const files={}
for(const f of fs.readdirSync('dist',{recursive:true})){
 if(!fs.statSync('dist/'+f).isFile()||f.startsWith('server/')||f.startsWith('.openai/')||f.startsWith('drizzle/'))continue
 if(f==='volt-cat-1024.png'||f==='icon.png')continue
 files['/'+f]=[types[f.split('.').pop()],fs.readFileSync('dist/'+f).toString('base64')]
}
files['/sw.js'][1]=Buffer.from(Buffer.from(files['/sw.js'][1],'base64').toString().replace(/"\/(icon|volt-cat-1024)\.png",?/g,'')).toString('base64')
await build({publicDir:false,build:{outDir:'dist/server',emptyOutDir:true,ssr:'worker.js',minify:true,rollupOptions:{output:{entryFileNames:'index.js'}}},define:{__ASSETS__:JSON.stringify(files)}})
fs.cpSync('.openai/hosting.json','dist/.openai/hosting.json')
fs.cpSync('drizzle','dist/drizzle',{recursive:true})
