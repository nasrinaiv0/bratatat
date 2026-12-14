// Package the original, opaque Volt Cat artwork for each native asset slot.
// Run from the repository root with ImageMagick 7 after replacing the master.
import {execFileSync} from 'node:child_process'
import {copyFileSync, writeFileSync} from 'node:fs'
const master = 'public/volt-cat-1024.png'
const res='android/app/src/main/res', catalog='ios/App/App/Assets.xcassets'
function pack(path, size, pad=0) {
 const extent=pad ? ['-background', '#7743ed', '-gravity','center','-extent',pad+'x'+pad] : []
 execFileSync('magick',[master, '-resize',size+'x'+size,...extent,'-strip','-alpha','off','PNG24:'+path])
}
for(const [density,scale] of Object.entries({mdpi:1,hdpi:1.5,xhdpi:2,xxhdpi:3,xxxhdpi:4})){
 const dest=res+'/mipmap-'+density
 pack(dest+'/ic_launcher_foreground.png',78*scale,108*scale)
}
for(const n of [180,192,512])pack('public/volt-cat-'+n+'.png',n)
pack('public/volt-cat-maskable.png',376,512)
copyFileSync(master,catalog+'/AppIcon.appiconset/AppIcon-512@2x.png')
const images=[1,2,3].map(scale=>{
 const filename='volt-'+scale+'x.png'
 pack(catalog+'/Splash.imageset/'+filename, 150*scale)
 return {filename,scale:scale+'x',idiom:'universal'}
})
writeFileSync(catalog+'/Splash.imageset/Contents.json',JSON.stringify({images,info:{author:'xcode',version:1}},null,2)+'\n')

