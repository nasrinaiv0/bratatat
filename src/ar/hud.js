import {cargo,supplyAt} from './supplies.js'

const cyan='#7ff5ff',ember='#ff906d',ink='#061424'
const colors=Object.fromEntries(Object.entries(cargo).map(([k,v])=>[k,'#'+v.tone.toString(16)]))
const half=Math.PI*.5
// Small vector decals also work on the Canvas-only fallback. No detector,
// recognition, segmentation or input from the camera is used to place them.
const symbols={
 mag:'M-5-7H4L6 4L2 7H-4ZM-2-3H2M-1 0H3M0 3H3',
 plus:'M-2-7H2V-2H7V2H2V7H-2V2H-7V-2H-2Z',
 shield:'M0-7L6-4V1Q6 5 0 8Q-6 5-6 1V-4Z',
 bolt:'M1-8L-6 1H-1L-2 8L6-2H1Z',
 battery:'M-6-5H6V5H-6ZM8-2V2M-3-2V2M0-2V2',
 box:'M0-7L7-4V4L0 7L-7 4V-4ZM-7-4L0 0L7-4M0 0V7',
 star:'M0-8L2-2L8 0L2 2L0 8L-2 2L-8 0L-2-2Z'
}
let paths

export function arenaHUD(c,g,p,aim,project,scale,arc,label){
 if(!paths)paths=Object.fromEntries(Object.entries(symbols).map(([id,d])=>[id,new Path2D(d)]))
 for(const rival of g.players){
   if(!rival.core||rival.left||!rival.hp||p.id===rival.id)continue
   const friend=p.team===rival.team,shield=rival.shield>g.t
   const {x,y,r,visible}=project(rival)
   if(!visible)continue
   const tint=friend||shield?cyan:ember
   // In co-op the team shares a single objective. Allies are labels, never
   // targets and never opaque obstacles in front of the shared boss.
   if(g.ar.coop){
     if(Math.hypot(x-aim.x,y-aim.y)>r*1.6)label(rival.name,x,y,13,cyan)
     continue
   }
   const w=Math.max(1.6*scale,Math.min(r*.055,4*scale))
   c.save()
   const edge=c.createRadialGradient(x,y,r*.36,x,y,r)
   edge.addColorStop(0,tint+'00');edge.addColorStop(.91,tint+(shield?'5b':'27'));edge.addColorStop(1,tint+'a8')
   c.fillStyle=edge;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill()
   arc(x,y,r,ink+'ae',w*1.7)
   arc(x,y,r,tint,w*.8)
   const gap=shield?.48:.28
   for(let i=0;i<4;i++)arc(x,y,r+w*1.75,tint,w,i*half-gap,i*half+gap)
   const mid=y-r-w*3-4*scale,width=Math.min(125*scale,Math.max(56*scale,r*1.8))
   c.fillStyle=ink+'ca';c.fillRect(x-width*.5-1,mid-1,width+2,6*scale+2)
   c.fillStyle='#ebfff3';c.fillRect(x-width*.5,mid,width*rival.hp/rival.max,2.7*scale)
   c.fillStyle=cyan;c.fillRect(x-width*.5,mid+3.4*scale,width*rival.armor/rival.maxArmor,2.4*scale)
   label((friend?'◆  ':'')+rival.name+(shield?'  ·  SHIELD':''),x,mid-11*scale,15,friend?cyan:'#fff')
   c.restore()
 }
 if(!aim.ground||p.pitch>-.14||!p.hp||g.suspended)return
 const selected=supplyAt(g,p)
 for(const item of g.supplies){
   if(item.ready>g.t||(item.x-p.x)**2+(item.z-p.z)**2>5.5**2)continue
   const {x,y,depth,visible}=project({...item,y:item.y+(item.kind==='crate'?.53:.36)})
   if(!visible)continue
   const hover=selected===item,size=Math.min(scale*1.5,Math.max(scale,aim.focal*.066/depth/13))
   if(!hover&&Math.abs(x-aim.x)<83*scale&&y<87*scale)continue
   const tint=colors[item.kind]
   c.save();c.translate(x,y)
   c.scale(size,size)
   c.globalAlpha=hover?1:.88
   c.fillStyle=ink+'db'
   c.beginPath();c.arc(0,0,14,0,Math.PI*2);c.fill()
   arc(0,0,14,tint,hover?2.4:1.2)
   if(hover)for(let i=0;i<4;i++)arc(0,0,18,tint,2.6,i*half-.34,i*half+.34)
   c.lineWidth=1.7;c.strokeStyle=tint;c.stroke(paths[cargo[item.kind].icon])
   c.restore()
 }
}
