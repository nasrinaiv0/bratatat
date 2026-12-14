// Build an offline comparison from unmodified, matching WebGL captures.
// Save the baseline under artifacts/before before running the new captures.
import {readFile,writeFile} from 'node:fs/promises'
import sharp from 'sharp'
import {existsSync} from 'node:fs'
const closeups=[
 ['prism-grove-rain','Ninth Grove · Rain and foliage'],
 ['prism-auto-golden','BGC · Vehicle bodywork'],
 ['palma-signal-night','Davao · Night signals'],
 ['palma-garden-day','Palma Market · Palm and planters'],
 ['prism-grove-day','Ninth Grove · Street trees']
]
const views=[
 ...closeups.filter(([key])=>['before','visual'].every(folder=>existsSync('artifacts/'+folder+'/'+key+'-000.png'))),
 ['prism-skyline-golden','Ninth Grove · Golden hour'],
 ['palma-corner-day','Palma Market · Day'],
 ['prism-arcade-night','BGC storefront · Night'],
 ['palma-frontage-day','Davao shop windows · Day'],
 ['prism-corner-day','Ninth Grove · Day'],
 ['palma-arcade-golden','Palma Market · Golden hour'],
 ['prism-street-rain','BGC · Rain'],
 ['bucana-spans-golden','Bucana Bridge · Golden hour']
]
const scenes=[]
for(const [key,label] of views){
 const row={label}
 for(const folder of ['before','visual']){
    const file='artifacts/'+folder+'/'+key+'-000.png'
    const raw=await readFile(file)
    const {width,height}=await sharp(raw).metadata()
    if(row.width&&row.width!==width)throw Error('Mismatched capture '+file)
    if(width/height!==16/9)throw Error('Mismatched aspect '+file)
    row.width=width
    row[folder]='data:image/png;base64,'+raw.toString('base64')
 }
 scenes.push(row)
}
const html=`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>BRATATAT • District review</title>
<style>
*{box-sizing:border-box}
body{margin:0;color:#f2f2f8;background:#0b1017;font:500 15px/1.45 system-ui,sans-serif}
main{margin:auto;max-width:1180px;padding:clamp(12px,3vw,42px)}
header,footer{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
h1{font:italic 950 22px system-ui;letter-spacing:-1px;margin:0}h1 small{font:650 11px system-ui;color:#bcf267;letter-spacing:2px;margin-left:9px}
select,button{border:0;background:#202a39;color:white;padding:12px;border-radius:10px;font:inherit;cursor:pointer}
figure{position:relative;aspect-ratio:16/9;margin:18px 0 12px;border-radius:14px;overflow:hidden;isolation:isolate}
img{width:100%;position:absolute;inset:0;user-select:none;pointer-events:none}
#past{clip-path:inset(0 calc(100% - var(--split)) 0 0)}
figure:after{content:"";position:absolute;top:0;bottom:0;left:var(--split);width:2px;background:white;box-shadow:0 0 6px #121212;pointer-events:none}
figure span{position:absolute;top:14px;left:14px;background:rgba(8,15,24,.68);padding:6px 11px;border-radius:7px;backdrop-filter:blur(12px);font-weight:700;font-size:12px;pointer-events:none}
figure span+span{left:auto;right:14px}
input{width:100%;height:100%;opacity:0;cursor:ew-resize;position:absolute;inset:0;margin:0}
figure:focus-within{outline:2px solid #bcf267}
#handle{position:absolute;left:var(--split);top:50%;translate:-50% -50%;border-radius:50%;background:white;color:#091019;box-shadow:0 3px 14px #0d101c77;height:38px;width:38px;display:grid;place-items:center;font-weight:bold;pointer-events:none;z-index:1}
footer{color:#a9b5c4;font-size:13px}
button{padding:8px 16px;margin-left:5px}button:hover{background:#bcf267;color:#090f16}
@media(max-height:500px){main{padding:8px}figure{width:min(100%,calc((100dvh - 124px)*16/9));margin:6px auto}footer{justify-content:center}footer span{display:none}select{padding:8px}}
</style>
<main>
<header><h1>BRATATAT <small>TITAN PROTOCOL</small></h1><select id="list" aria-label="Camera view"></select></header>
<figure style="--split:43%"><img id="current" alt="Updated game view"><img id="past" alt="Previous game view"><span>Before</span><span>After</span><input id="bar" type="range" value="43" aria-label="Before and after divider"><div id="handle">↔</div></figure>
<footer><span>Drag across the WebGL captures to compare the same camera angle.</span><div><button data-v="100">Before</button><button data-v="50">Split</button><button data-v="0">After</button></div></footer>
</main><script>
const scenes=${JSON.stringify(scenes)}
const get=id=>document.getElementById(id)
const list=get('list'),bar=get('bar')
for(const row of scenes)list.add(new Option(row.label))
function draw(){
 const s=scenes[list.selectedIndex]
 get('past').src=s.before
 get('current').src=s.visual
}
function split(){
 const v=Number(bar.value)
 document.querySelector('figure').style.setProperty('--split',v+'%')
 const labels=document.querySelectorAll('figure span')
 labels[0].hidden=v<17
 labels[1].hidden=v>83
 get('handle').style.display=v<2||v>98?'none':'grid'
}
document.querySelectorAll('button').forEach(b=>b.onclick=()=>{bar.value=b.dataset.v;split()})
list.onchange=draw
bar.oninput=split
draw()
</script></html>`
await writeFile(process.argv[2]||'artifacts/Districts.html',html)
