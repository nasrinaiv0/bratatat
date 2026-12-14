// Lossless assembly of Blender's denoised 16-bit render regions.
import sharp from 'sharp'
import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
const dir=process.argv[2]
const meta=JSON.parse(await readFile(join(dir,'layout.json')))
const {width,height,regions}=meta
if(!dir.match(/-regions\/?$/))throw Error('Pass a Blender -regions folder')
const pixels=Buffer.alloc(width*height*6)
const coverage=new Uint8Array(width*height)
for (const region of regions){
 const {left,top,width:w,height:h,x,y,file,bounds:[l,b,r,t]}=region
 if(x<0||y<0||x+w>width||y+h>height)throw Error('Out-of-bounds region '+file)
 // Preserve Blender's sRGB codes. A second ICC transform would shift
 // values even when both profiles are sRGB.
 const source=sharp(join(dir,file),{ignoreIcc:true})
 const data=await source.metadata()
 if(data.channels!==3||data.space!=='rgb16'||data.width!==r-l||data.height!==t-b||data.depth!=='ushort')throw Error('Unexpected region '+file)
 const raw=await source.extract({left,top,width:w,height:h}).toColourspace('rgb16').raw({depth:'ushort'}).toBuffer()
 for(let i=0;i<h;i++){
   const j=(i+y)*width+x
   if(coverage.subarray(j,j+w).includes(1))throw Error('Overlapping region '+file)
   coverage.fill(1,j,j+w)
   raw.copy(pixels,j*6,i*w*6,(i+1)*w*6)
 }
}
if(coverage.includes(0))throw Error('Incomplete frame')
const dest=dir.replace(/-regions\/?$/,'')
await sharp(new Uint16Array(pixels.buffer,pixels.byteOffset,pixels.length/2),{raw:{width,height,channels:3}}).toColourspace('rgb16').png().toFile(dest+'.png')
// Verify every 16-bit channel after encoding. In particular, a three-channel
// sRGB conversion with 8-bit intermediates can silently lose precision.
const decoded=await sharp(dest+'.png',{ignoreIcc:true}).toColourspace('rgb16').raw({depth:'ushort'}).toBuffer()
if(!decoded.equals(pixels))throw Error('Assembled PNG differs from the source samples')
await writeFile(dest+'.json',JSON.stringify(meta,null,2)+'\n')
