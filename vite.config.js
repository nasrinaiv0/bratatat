import {defineConfig} from 'vite'
import {fileURLToPath} from 'node:url'

// The hosted game and native shells can load the QR worker on demand.
// file:// downloads need the worker and all three game modes in one script.
export default defineConfig(({mode})=>{
 const single=mode==='standalone'
 const decoder=fileURLToPath(new URL('./src/ar/decoder.js',import.meta.url))
 return {
   resolve:{alias:{'#qr-worker':decoder+(single?'?worker&inline':'?worker')}},
   build:{
     rolldownOptions:single?{output:{codeSplitting:false}}:{},
     target:['es2022','chrome109','safari16'],
   },
 }
})
