import sharp from 'sharp'
for(const asset of ['grain','alloy']){
 await sharp('artifacts/'+asset+'.png').webp({lossless:true}).toFile('public/'+asset+'.webp')
}
