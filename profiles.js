const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
const value=(n,min,max,base)=>Number.isFinite(n)?clamp(n,min,max):base
export const names=['Two fingers','Three fingers','Four fingers']
export const controlNames={
 move:'Move',aim:'Aim',shoot:'Fire',shoot2:'Fire 2',scope:'ADS',zoom:'Zoom',
 laser:'Laser',deploy:'Drone',skill:'Skill',jump:'Jump',crouch:'Duck',swap:'Swap',
 ride:'Ride',view:'View',flight:'Fly',center:'Center',sprint:'Run',
 pause:'Pause',ammo:'Reload',radar:'Radar',health:'Health',status:'Score'
}
export function profile(state){
 const index=[0,1,2].includes(state.profile)?state.profile:0
 const source=state.profiles?.[index]||{}
 const defaultS=state.sensitivity||100
 return {
  index,fingers:index+2,positions:source.positions||{},sizes:source.sizes||{},alphas:source.alphas||{},
  left:!!source.left,floating:source.floating!==false,swipe:source.swipe!==false,
  size:value(source.size,70,145,100),opacity:value(source.opacity,28,100,100),
  x:value(source.x,20,220,defaultS),y:value(source.y,20,220,defaultS),
  gyro:value(source.gyro,25,180,100),ads:value(source.ads,20,150,82),
  model:Array.from({length:7},(_,b)=>value(source.model?.[b],25,180,100)),
  tactical:source.tactical!==false,extraFire:index!==0||!!source.extraFire,
  assist:source.assist!==false,auto:!!source.auto,
 }
}
export function saveProfile(state,p){
 state.profiles={...state.profiles,[p.index]:p};state.profile=p.index
}
export function resetPositions(state){
 const p=profile(state)
 p.positions={};p.sizes={};p.alphas={}
 saveProfile(state,p)
}

// A single geometry pass feeds the editor and the real controls, even when
// the CSS landscape fallback rotates the entire phone UI by 90 degrees.
export function layout(pref,W,H,insets={}){
 const side=Math.max(Math.min(W*.036,76),insets.x||0)
 const top=Math.max(.027*H,insets.top||0)
 const bottom=Math.max(.045*H,insets.bottom||0)
 const scale=pref.size*.01
 const compact=W<720||W/H<1.7
 const pad=clamp(H*.016,5,14)
 const btn=clamp(Math.min(H*.111,W*.055),W<640?34:40,70)
 const stick=clamp(Math.min(H*.232,W*.145),73,162)
 const fire=clamp(Math.min(H*.16,W*.087),46,112)
 const topButton=clamp(Math.min(H*.103,W*.053),34,60)
 const row=btn+pad
 const menu=side+topButton*.5
 const baseY=H-bottom-stick*.5
 const baseX=side+stick*.5
 const upY=H-bottom-stick-btn*.63-pad
 const fireX=side+stick+pad*1.65+fire*.5
 const actionX=side+stick+pad*1.65+btn*.5
 const crouchX=fireX+(fire+btn)/2+pad
 const actionY=H-bottom-btn*.69
 const ammoWidth=clamp(W*.146,91,202)
 const radarWidth=clamp(Math.min(W*.105,H*.201),63,154)
 const topY=top+topButton*.5
 const positions={
   move:[baseX,baseY,stick],
   aim:[W-baseX,baseY,stick],
   shoot:[W-fireX,baseY+stick*.054,fire],
   shoot2:[W*.255,H*.36,fire*.91],
   scope:[W-side-btn*.5-row*2,upY,btn],
   zoom:[W-side-btn*.5-row,upY,btn],
   laser:[W-side-btn*.5,upY,btn],
   jump:[W-crouchX-row,actionY,btn],
   crouch:[W-crouchX,actionY,btn],
   swap:[W-side-btn*.5-row*3,upY,btn],
   sprint:[baseX,upY,btn],
   deploy:[actionX,actionY,btn],
   skill:[actionX+row,actionY,btn],
   pause:[menu,topY,topButton],
   view:[menu+topButton+pad,topY,topButton],
   ride:[menu+(topButton+pad)*2,topY,topButton],
   flight:[menu+(topButton+pad)*3,topY,topButton],
   center:[menu+topButton*2+pad,topY,topButton*2.75,topButton],
   radar:[side+radarWidth*.5,top+topButton+pad*1.6+radarWidth*.5,radarWidth],
   status:[W*.5,topY,Math.min(W*.28,clamp(H*.33,132,236)),topButton*.89],
   ammo:[W-side-ammoWidth*.5,topY,ammoWidth,topButton],
   health:[W-side-ammoWidth*.5,top+topButton*1.51+pad,ammoWidth,topButton*.75],
 }
 if(compact){
   if(positions.sprint[1]-btn*.55<positions.radar[1]+radarWidth*.58)
     positions.sprint[0]+=stick*.9
 }
 if(pref.fingers===4){
   positions.scope=[W*.747,H*.36,btn*1.13]
   positions.jump=[W-side-btn*.5-row*2,upY,btn]
   positions.crouch=[W-crouchX,actionY,btn]
 }
 // On 4:3 tablets separate the two hands without overlapping their controls.
 if(W/H<1.55){
   positions.jump=[W-crouchX,H-bottom-btn*1.72-pad,btn]
   positions.crouch=[W-crouchX,actionY,btn]
 }
 const result={}
 for(const [id,[x,y,w,h=w]] of Object.entries(positions)){
   const saved=pref.positions[id]
   const ratio=value(pref.sizes[id],.65,1.65,1)*scale
   const width=Math.min(w*ratio,W*.68)
   const height=Math.min(h*ratio,H*.48)
   const marginX=width/2+(insets.x||0)+3
   const xx=clamp(value(saved?.x,0,1,x/W)*W,marginX,W-marginX)
   const yy=clamp(value(saved?.y,0,1,y/H)*H,height/2+(insets.top||0)+3,H-height/2-(insets.bottom||0)-3)
   result[id]={x:pref.left?W-xx:xx,y:yy,width,height,opacity:value(pref.alphas[id],.25,1,pref.opacity/100)}
 }
 return result
}
export function place(el,pos){
 const {x,y,width,height,opacity}=pos
 el.style.cssText=`left:${x-width/2}px;top:${y-height/2}px;width:${width}px;height:${height}px;opacity:${opacity};--btn-h:${height}px;`
}
export function safeInsets(root){
 const m=document.createElement('div')
 m.style.cssText='position:absolute;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'
 root.append(m)
 const css=getComputedStyle(m)
 const [t,r,b,l]=[css.paddingTop,css.paddingRight,css.paddingBottom,css.paddingLeft].map(x=>parseFloat(x)||0)
 m.remove()
 return innerWidth>=innerHeight?{x:Math.max(l,r),top:t,bottom:b}:{x:Math.max(t,b),top:r,bottom:l}
}
export function overlaps(positions,ids){
 const collisions=[]
 for(let i=0;i<ids.length;i++)for(let j=0;j<i;j++){
   const a=positions[ids[i]],b=positions[ids[j]]
   if(Math.abs(a.x-b.x)+.3<(a.width+b.width)/2&&Math.abs(a.y-b.y)+.3<(a.height+b.height)/2)
     collisions.push([ids[i],ids[j]])
 }
 return collisions
}
