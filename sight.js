import {arenaHUD} from './src/ar/hud.js'
import {angle,wrap,clip,distance} from './rules.js'
import {effects} from './effects.js'
import {plasma} from './electric.js'
import {asset} from './assets.js'

const tau=Math.PI*2
const red='#ff506b',green='#baff45',blue='#62efff',gold='#ffb83e'
const drone=new Image()
drone.src=asset('drone')

// The HUD and pulse effects share the perspective camera's 55° field of view.
export function optics(canvas,gun,mods,motion,quality,damageFx='Standard'){
 const c=canvas.getContext('2d')
 const fx=effects(c,motion,quality),floating=[],sparks=[],cells=[]
 const launches=new Map()
 const damageScale=damageFx==='Off'?0:damageFx==='Reduced'?.33:1
 let lastContact,damageBearing,confirmation,total=0,hitTint=red
 let impactColor=gold
 let energy=gun.tier?plasma(gun):'#ffca7d'
 let W,H,scale,p,control,origin,t,hitAt=-1e4,damageAt=-1e4,shotAt=-1e4,flash=0
 let focal,cy,sy,cp,sp,cr,sr,view
 function resize(w,h){
   if(W!==w||H!==h)launches.clear()
   W=w;H=h
   const dpr=Math.min(devicePixelRatio,quality?.economical?1:1.65,Math.sqrt(2097152/(w*h)))
   if(canvas.width!==Math.floor(w*dpr)||canvas.height!==Math.floor(h*dpr)){
     canvas.width=w*dpr;canvas.height=h*dpr
   }
   c.setTransform(dpr,0,0,dpr,0,0)
   scale=clip(h/670,.67,1.45)
 }
 function setup(pilot,aim,tip,time,eye){
  view=eye;cr=Math.cos(eye.roll||0);sr=Math.sin(eye.roll||0)
  p=pilot;control=aim;origin=tip;t=time
  focal=control.focal;cy=Math.cos(eye.yaw);sy=Math.sin(eye.yaw);cp=Math.cos(eye.pitch);sp=Math.sin(eye.pitch)
  c.clearRect(0,0,W,H)
  c.lineCap='round';c.lineJoin='round';c.textAlign='center';c.textBaseline='middle'
 }
 function project(u){
   const dx=u.x-view.x,dz=u.z-view.z,y=(u.y||0)-view.y
   const right=dx*cy-dz*sy,forward=dx*sy+dz*cy,up=y*cp-forward*sp
   const depth=forward*cp+y*sp
   const factor=focal/Math.max(.001,depth)
   const x=W/2+(right*cr+up*sr)*factor,sy2=H/2-(up*cr-right*sr)*factor
   return {x,y:sy2,r:Math.min(.4*H,(u.size||1)*factor),depth,visible:depth>.16&&x>-5&&x<W+5&&sy2>-5&&sy2<H+5}
 }
 function arc(x,y,r,color,width=1,a=0,b=tau){
   c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(x,y,r,a,b);c.stroke()
 }
 function line(a,b,color,width=1){
   c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke()
 }
 function fill(x,y,r,color){
   c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill()
 }
 function glow(x,y,r,color,alpha=1){
   c.save();c.globalAlpha*=alpha
   const g=c.createRadialGradient(x,y,0,x,y,r)
   g.addColorStop(0,color);g.addColorStop(1,'rgba(0,0,0,0)')
   c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore()
 }
 function label(str,x,y,n,color='#fff'){
   c.font='900 '+Math.round(n*scale)+'px Nunito, sans-serif'
   c.strokeStyle='#100e24c4';c.lineWidth=n*.23*scale;c.strokeText(str,x,y)
   c.fillStyle=color;c.fillText(str,x,y)
 }
 function pop(e){
   const point=project(e.contact||e)
   if(!point.visible||point.depth<.16)return
   const {x,y,r}=point
   const center=e.contact?project(e):point
   if(e.type==='burst')fx.explode(center.x,center.y,clip(r*(e.kind==='boss'?1.67:.85),17*scale,H*.16),t)
   if(!origin.tracers&&motion&&e.type!=='dodge'){
    for(let i=0;i<(e.type==='miss'?4:10)*(quality?.current.particles??1);i++){
     const a=i*2.4,speed=(.09+Math.random()*.31)*scale
     sparks.push({x,y,t,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed-.1,life:170+Math.random()*180})
    }
   }
   if(e.type==='miss')return
   const strike=e.type==='burst'
   if(p.core&&e.dmg>0){
     if(e.from!==p.id)return
     const prior=floating.find(a=>a.to===e.to&&t-a.t<570&&!a.strike)
     const value=(prior?.value||0)+e.dmg
     const point={x:x+32*scale,y:y-36*scale,t,text:value,to:e.to,value,
       color:strike?gold:e.absorbed?blue:'#fff',strike}
     if(prior)Object.assign(prior,point)
     else floating.push(point)
     return
   }
   const text=e.type==='dodge'?'EVADE':strike?e.points?'+'+e.points:'DRONE DOWN':e.dmg
   if(text!=null&&!(strike&&e.from===p.id&&e.points&&!control.live)){
    floating.push({x:x+r*.45,y:y-r*.46,t,text,color:e.type==='dodge'?blue:strike?gold:e.auto?green:'#fff',strike})
   }
 }
 function event(e){
   if(e.type==='fire'&&e.from===p.id){
     shotAt=t;flash=e.n
     if(!control.sniper)launches.set(e.shot,{x:origin.x,y:origin.y,t})
     if(motion&&!control.sniper&&quality.current.particles>.3){
       if(cells.length>=8)cells.shift()
       cells.push({t,x:W*.66,y:H*.76,spin:13+e.n%7})
     }
   }
   if(e.type==='block'||e.type==='miss'||e.type==='hit'||e.type==='burst'){
     const start=launches.get(e.shot)
     // A nearby impact can be resolved before the next rendered frame.
     if(start&&t-start.t<90&&!control.sniper){
       const end=project(e.contact||e)
       if(end.visible)beam(start,end,energy,2*scale,.75*(1-(t-start.t)/90))
     }
     launches.delete(e.shot)
   }
   if(e.type==='block'&&e.to===p.id){damageAt=t;hitTint=blue}
   if(e.type==='block'&&e.from===p.id){
    const v=project(e.contact||e)
    if(v.visible)floating.push({x:v.x,y:v.y,t,text:'SHIELD',color:blue})
   }
   if((e.type==='escape'||e.type==='wound')&&e.to===p.id||((e.type==='burst'||e.type==='hit')&&e.to===p.id)){
     damageAt=t;hitTint=p.core&&e.absorbed&&p.armor>0?'#4fdaff':red
     damageBearing=control.live?undefined:e.bearing
     return
   }
   if(e.type==='burst'||e.type==='hit'){
     if(e.from===p.id){
       const down=e.type==='burst'
       total+=e.dmg||0
       if(!e.auto){
         hitAt=t;lastContact=e.contact||e
         impactColor=down?'#ff6549':e.absorbed?'#77e7ff':'#fff'
       }
       if(down&&e.points&&(!control.live||p.core)){
         const result=e.auto?'DRONE ASSIST':e.kind==='titan'?'TITAN DOWN':e.kind==='wing'?'DRONE DOWN':e.streak>1?'COMBO ×'+e.streak:'ELIMINATION'
         confirmation={t,result,points:e.points}
       }
     }
     if(e.from===p.id||e.type==='burst')pop(e)
   }else if(e.type==='dodge'||e.type==='miss')pop(e)
 }
 function unit(u,gl){
   const v=project(u)
   const tint=u.ally?(u.companion?green:blue):u.kind==='medic'?green:red
   if(!v.visible){
     if(u.kind==='pilot'||u.companion)return
     const a=wrap(angle(p,u)-p.yaw)
     // A compact edge hint for solo targets outside the current camera.
     const dx=Math.abs(a)>.5?Math.sign(a):0,dy=v.y<H/2?-1:1
     c.save()
     c.translate(dx?W*(.5+.39*dx):clip(v.x,.33*W,.67*W),dx?H*.46:H*(.5+.30*dy))
     c.rotate(dx?dx===1?0:Math.PI:dy*Math.PI/2)
     c.beginPath();c.moveTo(8*scale,0);c.lineTo(-7*scale,-8*scale);c.lineTo(-4*scale,0);c.lineTo(-7*scale,8*scale);c.closePath()
     c.fillStyle=tint;c.fill();c.restore()
     return
   }
   const {x,y,r}=v
   const pilot=u.kind==='pilot'
   if(!gl){
     if(drone.naturalWidth)c.drawImage(drone,x-r,y-r*.69,2*r,1.38*r)
     else fill(x,y,r*.45,tint)
   }
   const near=Math.hypot(x-control.x,y-control.y)<r*1.2
   if(u.life){
     const age=clip((t-u.born)/u.life,0,1)
     if(!control.live||age>.72){
       const ring=r*1.09
       arc(x,y,ring,'#11192e55',3.3*scale)
       arc(x,y,ring,age>.74?red:'#ffeac3',2.3*scale,-tau/4,tau*age-tau/4)
     }
     if(u.strike&&t>u.strike-840){
       glow(x,y,r,red,.88)
       arc(x,y,r*(.38+.5*(u.strike-t)/840),red,3*scale)
       label('!',x,y-r-10*scale,20,red)
     }
   }
   const health=u.kind!=='titan'&&(pilot||u.hp<u.max||u.companion)
   if(health){
     const top=Math.max(28*scale,y-r*(pilot?.87:u.companion?.63:.82)),width=clip(1.22*r,38*scale,83*scale)
     c.fillStyle='#1a1327dc';c.fillRect(x-width/2-2,top-2,width+4,7*scale)
     c.fillStyle=tint;c.fillRect(x-width/2,top,width*clip(u.hp/u.max,0,1),3.5*scale)
     if(u.name)label(u.name,x,top-10*scale,14,u.ally?tint:'#fff')
   }
   if(u.shield>t){arc(x,y,r*1.16,'#5af4ffb2',3*scale);glow(x,y,r*1.4,blue,.4)}
   if(near&&!u.ally&&u.kind!=='titan'){
     for(let i=0;i<4;i++)arc(x,y,r*1.18,'#fff',2*scale,i*tau/4+.58,i*tau/4+1)
   }
   if(u.evade&&motion&&t-u.evade<470){
     const trail=project({...u,x:u.x-u.dx*1.55,z:u.z-u.dz*1.55})
     if(trail.visible){
       c.save();c.globalAlpha=1-(t-u.evade)/470
       for(const offset of [-.17,.12,.23]){
        line({x:trail.x,y:trail.y+offset*r},{x,y:y+r*offset},'#62efff8c',3*scale)
       }
       c.restore()
     }
   }
 }
 function beam(tail,head,color,width,power){
   c.save()
   c.globalCompositeOperation='lighter'
   c.globalAlpha=power*.18
   line(tail,head,color,width*4)
   c.globalAlpha=power*.69
   line(tail,head,color,width*1.85)
   c.globalAlpha=power
   line(tail,head,'#fff5cc',width*.65)
   c.restore()
 }
 function bullet(b){
   const v=project(b),own=b.from===p.id&&b.type==='pulse',age=t-b.born
   if(v.depth<.06)return
   const towards=b.team!==p.team
   const color=own?energy:towards?'#ff5c3a':b.type==='wing'?green:blue
   const width=clip(.042*focal/v.depth,1.3*scale,7*scale)
   const tail=project({x:b.x-b.vx*24,y:b.y-b.vy*24,z:b.z-b.vz*24})
   if(own&&!control.sniper){
    // The head is always the projection of the simulated pulse. Only
    // its short luminous trail bridges the two cameras at launch.
    const start=launches.get(b.id)
    const weight=start?clip(1-age/96,0,1)**2:0
    const prior=tail.depth>.16?tail:v
    const from=weight?{x:prior.x+(start.x-prior.x)*weight,y:prior.y+(start.y-prior.y)*weight}:prior
    if(v.visible||prior.visible)beam(from,v,color,width*.68,clip(1-age/280,.15,.92))
    if(v.visible){
      glow(v.x,v.y,width*2.8,color,.63)
      fill(v.x,v.y,width*.67,'#fff4cc')
    }
   }else if(v.visible||tail.visible){
    const r=clip((towards?.17:.086)*focal/Math.max(1,v.depth),2.6*scale,21*scale)
    if(tail.depth>.2)beam(tail,v,color,width,.86)
    glow(v.x,v.y,r*3.4,color,.98);fill(v.x,v.y,r,color);fill(v.x,v.y,r*.53,'#fff7dd')
    if(towards&&b.type==='enemy')arc(v.x,v.y,r*1.67,'#ff8668',1.4*scale)
   }
 }
 function objective(u,name,color){
   const v=project(u)
   const dx=wrap(angle(p,u)-p.yaw)
   const x=v.visible?v.x:dx>0?W*.91:W*.09
   const y=v.visible?clip(v.y-1.35*v.r,H*.22,H*.74):H*.45
   label((v.visible?'':dx>0?'› ':'‹ ')+name+'  '+Math.round(distance(p,u))+'m',x,y,14,color)
   if(v.visible)line({x,y:y+10*scale},v,color,2*scale)
 }
 function playerRing(u){
   const {x,y,r,visible}=project(u)
   if(!visible){
    const a=wrap(angle(view,u)-view.yaw)
    label(a>0?'›':'‹',W*(a>0?.9:.1),H*.43,33,blue)
    return
   }
   const tint=u.shield>t?blue:['#ff8665','#93f8ff','#ffcf54','#d7a1ff','#62ffbc','#ff92cf'][u.id]
   const width=Math.max(2,r*.085)
   fill(x,y,r,'#10103455')
   arc(x,y,r,'#121428aa',width*2)
   arc(x,y,r,tint,width)
   arc(x,y,r*.8,'#101428bb',width*1.2)
   arc(x,y,r*.8,'#fff',width,-tau/4,tau*(u.hp+u.armor)/(u.max+u.maxArmor)-tau/4)
   for(let i=0;i<4;i++)arc(x,y,r*1.14,tint,width*.55,i*tau/4-.15,i*tau/4+.15)
   label(u.name+'  ·  '+(u.shield>t?'SHIELD':u.hp+u.armor),x,y-r*1.25-9*scale,15)
 }
 function paint(g,units,gl){
   for(const [id,start] of launches)if(t-start.t>110)launches.delete(id)
   if(g.ar)arenaHUD(c,g,p,control,project,scale,arc,label)
   else if(g.type==='camera')for(const rival of g.players){
    if(rival.id!==p.id&&rival.hp>0)playerRing(rival)
   }
   if(g.flags)for(const f of g.flags){
     const home=f.team===p.team
     if(f.owner===p.id)label('RETURN TO BASE',W*.5,H*.24,16,green)
     else objective(f,home?(f.owner!=null?'RECOVER':'BASE'):'FLAG',home?blue:red)
   }
   if(g.hill)objective(g.hill,g.hill.team===null?'CONTROL':g.hill.team===p.team?'DEFEND':'CONTEST',gold)
   for(const box of g.pickups||[])if(box.ready<=g.t&&project(box).visible)objective(box,box.kind==='health'?'+ HP':'AMMO',green)
   for(const u of units)unit(u,gl)
   for(const b of g.bolts)if(!gl||b.from===p.id&&b.type==='pulse')bullet(b)
   const {x,y,sniper,laser}=control
   if(laser&&!sniper&&!p.charge&&p.switchAt<=t){
     line(origin,control,'#ff194455',4*scale)
     line(origin,control,'#ff3b63',1.25*scale)
   }
   if(!sniper)fx.flash(origin.x,origin.y,control,clip(1-(t-shotAt)/84,0,1),scale*(mods.silencer?.25:.86),flash)
   fx.render(t)
   while(cells.length&&t-cells[0].t>460)cells.shift()
   if(!sniper)for(const cell of cells){
    const age=(t-cell.t)/1000
    c.save()
    c.translate(cell.x+H*age*.93,cell.y+H*age*(3.4*age-.89))
    c.rotate(age*cell.spin)
    c.scale(scale,scale)
    c.fillStyle='#9b561f';c.fillRect(-9,-4,18,8)
    c.fillStyle='#ffd489';c.fillRect(-8,-3,16,3)
    c.fillStyle=energy;c.fillRect(5,-4,2,8)
    c.restore()
    glow(origin.x+H*age*.1,origin.y-H*age*.24,H*(.035+.12*age),'#cad2de',.12*(1-age/.46))
   }
   for(let i=sparks.length-1;i>=0;i--){
     const a=sparks[i],age=t-a.t
     if(age>a.life){sparks.splice(i,1);continue}
     const x=a.x+a.vx*age,y=a.y+a.vy*age+.00044*age**2
     line({x,y},{x:x-a.vx*21,y:y-a.vy*21},'#ffc33a',(1-age/a.life)*3*scale)
   }
   for(let i=floating.length-1;i>=0;i--){
     const a=floating[i],age=t-a.t
     if(age>680){floating.splice(i,1);continue}
     c.save();c.globalAlpha=clip((670-age)/225,0,1)
     label(a.text,a.x,a.y-(motion?age*.082:14),a.strike?27:a.value?24:19,a.color)
     c.restore()
   }
   if(p.vehicle>=0)return
   if(control.live){
    // The lens stays clear in both camera poses.
    const r=(sniper?5:7)*scale
    if(g.ar)for(let i=0;i<4;i++){
     const a=i*tau/4,dx=Math.cos(a),dy=Math.sin(a),length=(sniper?5:8)*scale
     const pos=d=>({x:x+d*dx,y:y+d*dy})
     line(pos(r),pos(r+length),'#0b1629b2',3.3*scale)
     line(pos(r),pos(r+length),'#fffe',1.6*scale)
    }
    if(sniper)arc(x,y,r+5*scale,'#fff9',1.15)
    if(t-shotAt<100)arc(x,y,r+3*scale,'#fff6',1)
    if(p.charge||p.ammo<=3&&(!g.ar||p.packs))label(p.charge?'RELOADING':'LOW AMMO',W*.5,H*.64,13,gold)
   }else if(control.ads>.08){
    c.save()
    c.globalAlpha=clip((control.ads-.08)/.74,0,1)
    const radius=H*(.436+.18*(1-control.ads))
    c.fillStyle='rgba(4,6,12,.87)'
    c.beginPath();c.rect(0,0,W,H);c.arc(x,y,radius,0,tau,true);c.fill('evenodd')
    arc(x,y,radius,'#141328',11*scale)
    arc(x,y,radius-6*scale,'#a3d2df8c',2*scale)
    for(let i=0;i<4;i++){
     c.save();c.translate(x,y);c.rotate(i*Math.PI/2)
     line({x:8,y:0},{x:radius,y:0},'#140e22',2)
     for(let j=1;j<9;j++){
       const d=j*radius/10,l=j%2?4:7
       line({x:d,y:-l},{x:d,y:l},'#140e22',1.3)
     }
     c.restore()
    }
    label(+control.mag.toFixed(1)+'×',x,y+radius*.67,16)
    c.restore()
   }else{
    const gap=control.gap*scale
    const length=scale*(8+Math.min(4,control.gap*.25))
    for(let i=0;i<4;i++){
     const a=i*tau/4
     const point=d=>({x:x+Math.cos(a)*d,y:y+Math.sin(a)*d})
     line(point(gap),point(gap+length),'#100f23aa',4*scale)
     line(point(gap),point(gap+length),'#fff',2.2*scale)
    }
   }
   if(laser){glow(x,y,13*scale,red,.82);fill(x,y,4*scale,'#ff264b')}
   if(control.live)fill(x,y,3*scale,'#0009')
   fill(x,y,1.66*scale,laser?'#fff':sniper?red:'#faffeb')
   if(confirmation&&t-confirmation.t<1100&&p.hp){
    const age=t-confirmation.t
    const width=216*scale,height=33*scale
    c.save()
    c.globalAlpha=clip((1100-age)/260,0,1)
    c.translate(W/2,H*.684+(motion?7*clip(1-age/110,0,1):0))
    c.transform(1,0,-.16,1,0,0)
    c.fillStyle='#0b141cee';c.fillRect(-width/2,-height/2,width,height)
    c.fillStyle='#ffd454';c.fillRect(-width/2,-height/2,4*scale,height)
    c.font='800 '+Math.round(15*scale)+'px "Exo 2",sans-serif'
    c.textAlign='left';c.fillText('+'+confirmation.points,-width/2+13*scale,0)
    c.fillStyle='white';c.textAlign='right';c.fillText(confirmation.result,width/2-11*scale,0)
    c.restore()
   }
   if(t-hitAt<195&&lastContact){
    const {x,y,visible}=project(lastContact)
    if(visible)for(let i=0;i<4;i++){
      const a=(i+.5)*tau/4
      const point=d=>({x:x+Math.cos(a)*d*scale,y:y+Math.sin(a)*d*scale})
      const offset=motion?5*clip(1-(t-hitAt)/105,0,1):0
      line(point(9+offset),point(20+offset),'#162331bb',6*scale)
      line(point(9+offset),point(20+offset),impactColor,3.4*scale)
    }
   }
   if(Number.isFinite(damageBearing)&&t-damageAt<830){
     const direction=damageBearing-view.yaw-Math.PI/2
     const radius=H*.171
     c.save()
     c.globalAlpha=clip((830-(t-damageAt))/425,0,1)
     arc(W/2,H/2,radius,'#2c1019ac',11*scale,direction-.42,direction+.42)
     arc(W/2,H/2,radius,'#ff4842',7*scale,direction-.41,direction+.41)
     arc(W/2,H/2,radius,'#fff5d2',2*scale,direction-.19,direction+.19)
     c.restore()
   }
   const amount=control.live?damageScale:1
   if(amount&&t-damageAt<415){
     const shade=c.createRadialGradient(W/2,H/2,H*.24,W/2,H/2,W*.56)
     shade.addColorStop(0,hitTint+'00');shade.addColorStop(1,hitTint)
     c.globalAlpha=amount*.65*(1-(t-damageAt)/415);c.fillStyle=shade;c.fillRect(0,0,W,H);c.globalAlpha=1
   }
 }
 return {resize,setup,event,paint,project,get damage(){return total},equip(next,data){launches.clear();gun=next;mods=data;energy=gun.tier?plasma(gun):'#ffca7d';shotAt=-1e4}}
}
