// Four small Cycles equirectangular probes. They supply specular lighting,
// never a replacement for the 3D scene or a background panorama.
import {spawnSync} from 'node:child_process'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import sharp from 'sharp'

const output='artifacts/probes'
await mkdir(output,{recursive:true})
const cities=process.argv.slice(2)
if(!cities.length)cities.push('davao','bgc')
for(const city of cities){
 if(!['davao','bgc'].includes(city))throw Error('Unknown district')
 for(const climate of ['day','night']){
   const flags=['--angle','probe','--weather',climate,'--size','1536','--samples','24','--out',output]
   const headless=process.env.BLENDER_PYTHON
   const result=headless?spawnSync(headless,['blender/headless.py','render',city,...flags],{stdio:'inherit'}):
     spawnSync('blender',['-b',`blender/${city}/${city}_master.blend`,'-t','4','--python-exit-code','1','-P','blender/render.py','--',...flags],{stdio:'inherit'})
   if(result.error||result.status!==0)throw result.error||Error('Render failed')
   const base=`${output}/${city}-probe-${climate}`
   const dst=`public/world/${city}/${climate}.webp`
   const encoded=await sharp(base+'.png').resize(1024,512).webp({quality:91}).toFile(dst)
   const report=JSON.parse(await readFile(base+'.json','utf8'))
   report.output={file:dst,width:encoded.width,height:encoded.height,bytes:encoded.size}
   await writeFile('docs/assets/'+city+'-probe-'+climate+'.json',JSON.stringify(report,null,2)+'\n')
   console.log('Encoded',dst,encoded.size)
 }
}
