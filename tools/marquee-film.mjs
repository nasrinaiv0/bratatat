// Encode three full-motion channels into one texture so mobile uses only
// one hardware decoder. Input clips are our own deterministic WebGL tour.
import sharp from 'sharp'
import {spawnSync} from 'node:child_process'
import {mkdir,writeFile} from 'node:fs/promises'
const dir='artifacts/film',tmp='artifacts/signage'
await mkdir(tmp,{recursive:true})
const reels=[
 ['palma-boss-downpour','prism-skyline-golden','prism-grove-rain','palma-boss-downpour'],
 ['prism-skyline-golden','prism-auto-golden','palma-signal-night','prism-auto-golden'],
 ['bucana-spans-golden','palma-frontage-day','prism-grove-rain','bucana-spans-golden']
]
const slogans=[
 [['BRATATAT','タイタン起動','TITAN   PROTOCOL'],['VOLT CAT','電光石火','NINTH   GROVE'],['COLOSSUS','巨人襲来','BOSS   RAID'],['BRATATAT','戦闘開始','AIM. FIGHT. DOMINATE.']],
 [['AQUILA','星の彼方へ','ORBITAL   SERIES'],['ELECTRIC','未来へ走る','DRIVE   THE   NIGHT'],['BGC  09','眠らない街','NIGHT   DRIVE'],['AQUILA','光を追え','BEYOND   ORBIT']],
 [['AGOS','海の光','OCEAN   LIGHTS'],['DAVAO','南の風','TROPICAL   CITY'],['AFTER RAIN','雨のち晴れ','NINTH   GROVE'],['BUCANA','橋を渡る','TRAVEL   DAVAO']]
]
function run(args){
 const result=spawnSync('ffmpeg',['-v','error','-y',...args],{stdio:'inherit'})
 if(result.status)throw Error('ffmpeg failed')
}
for(let r=0;r<3;r++){
 await writeFile(tmp+'/reel'+r+'.txt',reels[r].map(s=>"file '../film/"+s+".mp4'").join('\n'))
 const color=['#c9ff31','#ffe295','#52ffe4'][r]
 const tint=['#34137f','#7c1031','#003d66'][r]
 for(const [j,[title,jp,sub]] of slogans[r].entries()){
   // The LED panel is physically curved and carries its own side return.
   // Keep the central region free for the moving Blender mascot.
   const path=tmp+'/ink'+r+'-'+j+'.png'
   const px=Math.min(66,482/title.length)
   const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="704" height="320">
    <defs>
     <linearGradient id="fog"><stop stop-color="#090922" stop-opacity=".91"/><stop offset=".46" stop-color="${tint}" stop-opacity=".53"/><stop offset=".92" stop-color="${tint}" stop-opacity=".04"/></linearGradient>
     <linearGradient id="fl"><stop stop-color="${tint}" stop-opacity=".9"/><stop offset="1" stop-color="${tint}" stop-opacity=".22"/></linearGradient>
    </defs>
    <rect width="704" height="320" fill="url(#fog)"/>
    <path d="M0 0H517L400 320H0Z" fill="url(#fl)" opacity=".44"/>
    <path d="M0 295H704V320H0Z" fill="#070a22" opacity=".88"/>
    <path d="M0 295H182L172 320H0Z" fill="${color}"/>
    <g font-family="DejaVu Sans" font-weight="bold">
      <text x="22" y="44" fill="white" font-size="15" letter-spacing="3">BGC   /   0${r+1}</text>
      <text x="641" y="44" fill="${color}" font-size="16">0${j+1}</text>
      <text x="24" y="313" font-size="14" fill="#10122a" letter-spacing="2">NINTH GROVE</text>
      <text x="202" y="313" fill="#f2f5ff" font-size="14" letter-spacing="5">B O N I F A C I O     +     T A G U I G</text>
      <text x="26" y="111" font-size="29" letter-spacing="5" font-family="Noto Sans CJK JP" fill="${color}">${jp}</text>
      <text x="48" y="178" font-size="${px}" transform="skewX(-8)" letter-spacing="-1.8" fill="#ffffff">${title}</text>
      <text x="26" y="213" font-size="18" letter-spacing="2.2" fill="${color}">${sub}</text>
      <path d="M26 235h54l-5 7H21ZM87 235h11l-5 7H82ZM104 235h10l-5 7H99Z" fill="${color}"/>
    </g>
   </svg>`
   await sharp(Buffer.from(svg)).png().toFile(path)
 }
}
const inputs=[],filters=[]
for(let r=0;r<3;r++){
 inputs.push('-f','concat','-safe','0','-i',tmp+'/reel'+r+'.txt','-framerate','1/2','-i',tmp+'/ink'+r+'-%d.png')
 filters.push(`[${2*r}:v]fps=24,scale=704:396,crop=704:320:0:38,eq=saturation=1.49:contrast=1.105:brightness=0.031,setsar=1[film${r}]`)
 filters.push(`[${2*r+1}:v]fps=24,format=rgba[ink${r}]`)
 filters.push(`[film${r}][ink${r}]overlay=x='-19*pow(max(0,1-6*mod(t,2)),3)':y=0,drawbox=x=0:y=0:w=704:h=3:c=white@0.53:t=fill[out${r}]`)
}
filters.push('[out0][out1][out2]vstack=inputs=3[out]')
run([...inputs,'-filter_complex_threads','2','-filter_complex',filters.join(';'),'-map','[out]','-an','-frames:v','192','-c:v','libx264','-preset','fast','-crf','22','-maxrate','1800k','-bufsize','2100k','-pix_fmt','yuv420p','-profile:v','main','-movflags','+faststart','public/world/bgc/avenue.mp4'])
