// Lossless assembly of Blender's denoised 16-bit render regions.
import sharp from 'sharp'
import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
const dir=process.argv[2]
const meta=JSON.parse(await readFile(join(dir,'layout.json')))
const {width,height,regions}=meta
const pixels=Buffer.alloc(width*height*6)
for (const region of regions){
 const {left,top,width:w,height:h,x,y,file,bounds:[l,b,r,t]}=region
 const source=sharp(join(dir,file))
 const data=await source.metadata()
 if(data.width!==r-l||data.height!==t-b||data.depth!=='ushort')throw Error('Unexpected region '+file)
 const raw=await source.extract({left,top,width:w,height:h}).toColourspace('rgb16').raw({depth:'ushort'}).toBuffer()
 for(let i=0;i<h;i++)raw.copy(pixels,((i+y)*width+x)*6,i*w*6,(i+1)*w*6)
}
const dest=dir.replace(/-regions\/?$/,'')
await sharp(new Uint16Array(pixels.buffer,pixels.byteOffset,pixels.length/2),{raw:{width,height,channels:3}}).toColourspace('rgb16').png().toFile(dest+'.png')
await writeFile(dest+'.json',JSON.stringify(meta,null,2)+'\n')
