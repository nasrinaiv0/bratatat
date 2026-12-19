import {finishRig} from './alloy.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {droneBay} from './rules.js'

// Mesh construction in illustration coordinates. The same object is used by
// the turntable and the first-person scene, including both sides and the top.
const dark='#1a1932',ink='#0c0b1b',alloy='#494561',steel='#938da7',white='#f2f4ff'
function kit(compact=false){
 const parts=new Map()
 const make=(geo,color,x=0,y=0,z=0,rotate=0)=>{
  geo.rotateX(rotate);geo.translate(x,-y,z)
  const clean=geo.index?geo.toNonIndexed():geo
  if(clean!==geo)geo.dispose()
  if(!parts.has(color))parts.set(color,[])
  parts.get(color).push(clean)
 }
 function plate(points,z,width,color,b=2){
  const shape=new T.Shape()
  for(let i=0;i<points.length;i+=2)shape[i?'lineTo':'moveTo'](points[i],-points[i+1])
  shape.closePath()
  const geo=new T.ExtrudeGeometry(shape,{depth:width,bevelEnabled:!!b,bevelSegments:1,steps:1,bevelSize:b,bevelThickness:b,curveSegments:2})
  make(geo,color,0,0,z-width/2)
 }
 function rect(x,y,z,w,h,d,c,b=1.5){
  if(compact&&Math.min(w,h,d)<14)b=0
  if(!b)return make(new T.BoxGeometry(w,h,d),c,x+w/2,y+h/2,z)
  const k=Math.min(w/4,h/4,b*2)
  plate([x+k,y,x+w-k,y,x+w,y+k,x+w,y+h-k,x+w-k,y+h,x+k,y+h,x,y+h-k,x,y+k],z,d,c,b)
 }
 function tube(x,y,z,len,r,c,dir='x',r2=r,n=16){
  if(compact)n=Math.min(n,r<11?6:10)
  const geo=new T.CylinderGeometry(r2,r,len,n)
  if(dir==='x')geo.rotateZ(-Math.PI/2)
  if(dir==='z')geo.rotateX(Math.PI/2)
  make(geo,c,x,y,z)
 }
 function mirror(fn){fn(1);fn(-1)}
 function done(){
  const group=new T.Group()
  for(const [key,geos] of parts){
    const geometry=mergeGeometries(geos,false)
    const glow=key[0]==='!'
    const color=glow?key.slice(1):key
    const mat=glow?new T.MeshBasicMaterial({color}):new T.MeshPhongMaterial({color,shininess:44,specular:color===ink?0x201931:0x41405a})
    group.add(new T.Mesh(geometry,mat))
    geos.forEach(g=>g.dispose())
  }
  return group
 }
 return {plate,rect,tube,mirror,done}
}
export function blaster(gun,mods={},detailed=true,field){
 const {plate:p,rect:r,tube:t,mirror:both,done}=kit(!detailed)
 const b=gun.base, variant=gun.skin, classic=b===0
 const h=gun.h??0,accentHue=gun.accent??0
 const color=variant?'hsl('+h+',95%,56%)':['#8e30ff','#ff298f','#ff8322','#2acffa','#fe304f','#ffbc21','#9acb14'][b]
 const edge='hsl('+h+',82%,32%)'
 const glow='!'+(variant?'hsl('+accentHue+',100%,70%)':['#2dffc4','#ff99ef','#fff59a','#85fbff','#ffb363','#fff47a','#c4ff2c'][b])
 const shell=classic?white:color
 const accent=classic?color:variant?'hsl('+accentHue+',85%,66%)':white
 const mini=b===5,compact=b===1,large=b===6,ice=b===3,red=b===4
 const tip=[672,570,670,741,675,486,680][b]
 const body=ice?552:tip-34
 // Rear fin and stepped plates.
 if(!mini&&!field?.arena){
  const x=compact?79:red?54:large?32:0
  const down=compact?170:large?184:red?174:218
  p([x,90,x+28,67,173,68,225,91,213,139,148,143,x+50,down,x+17,down],0,41,dark,5)
  p([x+26,77,128,62,197,78,148,123,x+71,123,x+42,down-26,x+21,down-25],0,47,alloy,3)
  r(x,90,0,19,down-103,55,ink,4)
  for(let i=0;i<5;i++)r(x-5,99+i*((down-116)/5),0,6,5,51,alloy,.6)
  both(s=>{
   p([x+16,89,x+31,66,134,71,184,75,141,116,x+59,117,x+39,down-22,x+18,down-29],s*25,6,shell,2)
   p([x+16,88,x+29,69,x+52,72,x+38,122,x+28,down-38,x+39,down-8,x+23,down-5,x+7,down-34],s*28,7,color,2)
   if(!compact){
    p([x+37,84,x+45,87,x+53,112,x+43,120],s*31,3,ink,2)
    p([x+39,88,x+43,89,x+50,110,x+46,112],s*33,3,glow,.4)
    p([x+52,181,134,129,160,130,149,144,x+62,190],s*24,4,steel,1.8)
   }
   if(classic)for(let i=0;i<3;i++)p([89+i*10,71,96+i*10,71,88+i*10,80,81+i*10,80],s*29,2,color,.2)
  })
 }
 // Dark floating grip and a loop of illuminated trim.
 p([194,115,308,116,312,150,240,153,207,225,219,246,196,258,148,235,192,165,178,144],0,42,dark,4)
 p([192,145,229,172,198,233,211,252,157,229],0,46,alloy,3)
 p([153,228,182,218,214,248,200,259,149,239],0,52,color,2)
 both(s=>{
  p([191,168,211,182,186,224,166,220],s*24,5,ink,1)
  for(let i=0;i<3;i++)p([174+i*5,214-i*10,193+i*5,207-i*10,191+i*5,211-i*10,171+i*5,218-i*10],s*28,1,i===1?glow:steel,.3)
  p([223,140,244,179,294,179,311,141,327,141,302,190,235,190,207,145],s*8,12,alloy,2)
 })
 if(!mini&&!red&&!large&&!field?.arena){
  const ex=compact?32:ice?7:48
  p([294,115,355,123,363+ex,256,305+ex,273],0,47,dark,5)
  p([306,130,344,131,354+ex,254,322+ex,264],0,51,glow,2)
  p([298+ex,249,358+ex,226,375+ex,258,318+ex,287,300+ex,277],0,59,color,4)
  both(s=>{
   for(let j=0;j<3;j++)p([307+ex+j*10,256-j*4,314+ex+j*10,253-j*4,308+ex+j*10,268-j*4,301+ex+j*10,271-j*4],s*31,2,white,.35)
   p([318,149,342+ex,218,331+ex,232,306,154],s*27,1,'!#c3fffa',.4)
  })
 }
 if(large||red){
  t(477,153,0,300,33,ink)
  for(let i=0;i<6;i++)t(408+i*32,153,0,17,36,i%2?color:alloy)
  if(large){
   t(345,179,0,88,74,alloy,'z',74,20)
   both(s=>{t(345,179,s*47,10,66,color,'z',65,20);t(345,179,s*54,8,51,dark,'z',50,20);t(345,179,s*60,8,33,glow,'z',28,10)})
  }
 }
 // Core, power cell and a set of armored fins.
 const x1=mini?174:137
 r(x1,74,0,body-x1,56,52,ink,5)
 p([x1+32,76,250,59,body-31,61,body+14,84,body-9,121,410,121,358,150,284,142,237,126,x1,121],0,49,alloy,3)
 r(x1+49,54,0,Math.max(100,body-x1-110),17,41,dark,1)
 for(let i=x1+52;i<body-68;i+=14)r(i,52,0,9,7,37,alloy,1)
 p([x1,91,210,75,252,69,286,118,251,145,209,128,x1,124],0,58,dark,4)
 p([275,112,395,110,370,153,301,175],0,59,color,3)
 if(!mini&&!ice&&!red&&!large){
  const x=compact?426:490
  p([x-22,116,x+43,121,x+21,153,x+11,230,x-23,229,x-7,153],0,38,dark,4)
  for(let j=0;j<4;j++)r(x+14-j*2,151+j*15,0,8,9,39,alloy,1)
  r(x-24,220,0,39,10,42,color,2)
  both(s=>r(x-5,162,s*21,4,34,4,glow,.5))
 }
 // Front energy emitter and segmented ceramic trim.
 t((body+tip)/2+16,96,0,tip-body+74,18,dark)
 const size=large?48:mini?22:ice?16:24
 if(ice){
  for(let i=0;i<4;i++)t(575+i*33,96,0,10,21,i===0?glow:alloy)
  r(589,80,0,120,7,26,color,1)
 }
 if(large)for(let i=0;i<6;i++)t(636,95+Math.sin(i*Math.PI/3)*31,Math.cos(i*Math.PI/3)*31,105,12,i%2?alloy:dark)
 t(tip+3,96,0,22,size+3,alloy)
 t(tip+13,96,0,7,size+1,glow)
 t(tip+47,96,0,60,size+3,dark,'x',size)
 t(tip+75,96,0,7,size+1,alloy)
 t(tip+79,96,0,4,size*.72,ink)
 t(tip+82,96,0,3,size*.43,glow)
 for(let j=0;j<3;j++)both(s=>p([tip+24+j*13,102,tip+30+j*13,92,tip+36+j*13,92,tip+30+j*13,102],s*(size+1),3,glow,.3))
 both(s=>{
  const a=s*32
  p([x1,113,x1+45,74,269,67,299,92,258,100,271,114,224,139,199,121,x1,124],a,7,shell,2)
  for(let j=0;j<2;j++)p([x1+18+j*17,120,x1+64+j*17,75,x1+74+j*17,75,x1+29+j*17,120],s*37,2,accent,.6)
  r(266,79,s*32,110,32,9,ink,3)
  t(324,96,s*36,90,13,glow)
  t(318,96,s*36,67,10,glow)
  for(const x of [279,285,364,370])t(x,96,s*36,5,16,dark)
  r(296,90,s*49,50,3,2,'!#eafffd',.3)
  p([255,65,body-36,63,body+8,93,body-1,99,408,100,376,78,266,79],a,10,shell,2)
  p([286,137,309,113,375,114,422,99,body,102,body-12,128,433,128,378,141,317,136,289,176,272,174,300,138],a,7,shell,2)
  p([263,65,306,66,294,75,254,77],s*39,3,accent,.7)
  p([239,116,280,116,295,126,268,126],s*36,4,accent,.7)
  if(body>485){
    p([379,84,body-37,84,body,103,body-26,112,486,112,454,133,344,143],s*39,6,dark,2)
    for(let i=0;i<3;i++)p([body-67+i*14,106,body-60+i*14,96,body-54+i*14,96,body-61+i*14,106],s*44,3,glow,.4)
    for(let i=0;i<3;i++)p([461+i*14,77,476+i*14,64,489+i*14,64,474+i*14,77],s*39,4,accent,.4)
    p([409,78,464,76,419,103,465,99,382,147,404,115,370,117],s*45,4,glow,.4)
    p([391,119,421,111,388,140],s*48,1,'!#e1ffff',.2)
    for(let i=0;i<3;i++)r(body-85+i*10,116,s*38,4,8,2,edge,.4)
  }
  for(const x of [211,320,body-18]){
   const y=x===320?128:x===211?86:83
   t(x,y,s*38,4,5,alloy,'z',5,8);t(x,y,s*41,3,2,ink,'z',2,6)
  }
  // Volt Cat crest on both faces.
  p([213,100,216,92,222,98,234,98,241,92,242,108,237,115,229,119,219,115],s*39,3,ink,.4)
  p([218,102,227,105,224,109,220,107],s*42,1,glow,0)
  p([232,105,239,102,237,108,233,109],s*42,1,white,0)
 })
 // Interchangeable game effects.
 if(mods.silencer){
  t(tip+130,96,0,128,31,dark,'x',28)
  for(let i=0;i<6;i++)t(tip+86+i*17,96,0,11,32,i===1?glow:i===5?color:alloy)
  t(tip+192,96,0,12,28,color,'x',24)
  t(tip+200,96,0,5,17,ink)
 }
 if(mods.laser){
  both(s=>{
   r(body-121,97,s*54,81,26,24,dark,2)
   t(body-38,110,s*54,13,12,alloy)
   t(body-30,110,s*54,4,7,'!#ff344e')
   r(body-107,107,s*67,48,4,3,'!#ff344e',.4)
  })
 }
 if(field?.arena){
  // Raised, open mount for the camera visor. The closed arcade sight stays
  // on the city kit and the inventory turntable.
  r(253,41,0,101,17,64,alloy,3)
  r(275,28,0,64,17,53,dark,2)
  both(s=>{
    r(267,47,s*33,74,3,4,glow,.55)
    for(let i=0;i<4;i++)r(287+10*i,38,s*30,5,6,3,steel,.5)
  })
 }else if(mods.scope||ice){
  r(259,24,0,119,32,45,alloy,2)
  t(310,1,0,214,24,dark)
  for(const [a,len,rad,c] of [[214,55,43,alloy],[202,9,44,color],[382,60,35,color],[410,16,40,ink],[322,40,34,edge],[295,8,26,glow],[185,9,37,dark],[179,6,28,'!#38f8e7'],[420,8,28,'!#26fdcc']])t(a,1,0,len,rad,c)
  t(312,-37,0,32,18,dark,'y')
  both(s=>t(316,0,s*35,25,15,alloy,'z'))
 }else{
  r(268,47,0,96,10,52,dark,1)
  r(285,17,0,65,30,53,ink,4)
  r(282,10,0,69,31,44,field?ink:glow,2)
  if(field&&detailed){
    both(s=>{
      r(279,12,s*22,7,27,4,alloy,.8)
      r(291,13,s*26,14,3,3,glow,.3)
    })
    r(279,9,0,6,4,41,dark,.6)
    r(279,37,0,6,4,41,steel,.6)
  }
  r(298,3,0,52,8,55,shell,1.5)
  both(s=>{
   p([271,37,281,19,333,17,348,5,358,5,351,47,288,46],s*26,7,edge,1.8)
   p([288,21,311,42,335,21],s*32,1,shell,.5)
   p([302,25,320,25,311,34],s*34,2,accent,.1)
  })
 }
 if(detailed){
 // Surface relief is modeled on both faces. The ceramic shell sits above
 // the vents, graphite seams and luminous serial stripe.
 const trim='#6f7389',metal='#bdc1ca',black='#080c16',rubber='#282835'
 const serial=[0x7b6f,0x2c97,0x739f,0x73cf,0x5bc9,0x79cf,0x79ef,0x7249]
 const mark=(n,x,y,z,s,c)=>{
   for(let j=0;j<15;j++){
     if(serial[n]&(1<<(14-j)))r(x+(j%3)*2,y+Math.floor(j/3)*2,z,1.83,1.84,1,c,0)
   }
 }
 both(s=>{
   // Etched identification on a flush inset. Keep the accent contrast
   // without relying on a separate image or a transparent decal pass.
   r(388,63,s*39,48,14,2,ink,.45)
   for(let i=0;i<5;i++)r(391+3*i,66,s*40.5,i%2?.85:1.74,7,1,i===0?glow:metal,0)
   mark(0,418,65,s*40.5,s,metal);mark(b+1,426,65,s*40.5,s,white)
   for(let i=0;i<6;i++){
     const q=x1+31+i*8
     p([q,65,q+4,65,q+8,58,q+4,58],s*27,3,i%3?black:metal,.3)
   }
   // Molded rubber panels, corner bevels and segmented ceramic grip.
   for(let i=0;i<6;i++){
     const x=191-i*3.2,y=174+i*7.2
     p([x,y,x+17,y+6,x+16,y+9,x-1,y+3],s*28,2,black,.32)
   }
   if(!mini&&!field?.arena){
     const rear=compact?137:large?70:red?96:33
     for(let i=0;i<4;i++)r(rear+2*i,83+i*5,s*34,16,2,1.5,i===0?metal:rubber,.23)
     for(const x of [rear+8,Math.max(rear+20,117)]) {
       t(x,79,s*34,2,3.6,black,'z',3.6,8)
       t(x,79,s*35.5,1.4,2.4,trim,'z',2.4,6)
     }
   }
   if(body>485){
     const length=body-503
     // Air channels and suspended charge lattice. The color changes with
     // the finish while the internal cavity remains neutral.
     r(456,87,s*43,length+20,18,4,black,1)
     for(let i=0;i<Math.max(2,Math.floor((length+12)/13));i++){
       const x=463+13*i
       p([x,102,x+5,89,x+11,89,x+6,102],s*46,2.3,i%3===1?trim:rubber,.37)
       r(x-.5,91,s*46,1.5,7,.9,i%2?glow:alloy,0)
     }
     p([463,112,body-12,107,body-24,115,471,124],s*42,3,alloy,.89)
     for(let i=0;i<4;i++)r(body-57+7*i,112,s*45,3,4,1.6,i===3?accent:metal,0)
     for(const [x,y] of [[459,115],[body-23,78],[361,123],[281,125],[400,73]]) {
       t(x,y,s*42,3,4.15,ink,'z',4.15,10)
       t(x,y,s*44,1.5,2.9,metal,'z',2.9,8)
       t(x,y,s*45,1.5,1.68,rubber,'z',1.68,6)
     }
   }
   if(large){
     for(let j=0;j<14;j++){
       const x=345+54*Math.cos(j*Math.PI/7),y=179+54*Math.sin(j*Math.PI/7)
       t(x,y,s*62,3.5,3,j%3===1?glow:ink,'z',2,6)
     }
     t(345,179,s*67,6,26,ink,'z',23)
     t(345,179,s*71,3,21,trim,'z',18,8)
     t(345,179,s*74,3,10,glow,'z',10,8)
   }
   if(red){
     p([413,126,593,126,615,148,591,179,410,174,393,157],s*36,8,color,2)
     for(let j=0;j<8;j++){
      const x=423+j*21
      p([x,134,x+9,134,x+1,165,x-8,165],s*41,3,ink,1)
      r(x,139,s*44,1.75,6,1.5,steel,0)
     }
   }
   if(b===2){
     p([429,62,462,29,548,29,597,61,569,67,537,45,465,45,450,62],s*17,15,ink,2)
     p([458,35,536,34,550,42,451,42],s*27,3,accent,1.4)
     p([523,131,561,129,556,189,537,201,510,165],s*27,11,color,3)
     for(let i=0;i<3;i++)r(529,143+i*9,s*35,22,5,3,black,.6)
   }
   if(compact){
     p([213,55,245,36,260,38,261,55],s*17,14,edge,2)
     r(142,94,s*38,31,12,3,ink,.6)
     r(146,97,s*41,22,5,1.1,glow,.2)
   }
 })
 for(let j=0;j<3;j++)t(tip+22+j*5,96,0,2.4,size+4,j===0?trim:ink)
 for(let i=0;i<5;i++)t(tip+58+i*4,96,0,2,size+1,i===3?trim:ink)
 if(!field?.arena&&(mods.scope||ice)){
   t(176,1,0,6,30,ink)
   t(172,1,0,5,26,'#155248')
   t(171,1,0,6,19,'#08222f')
   t(167,5,8,1.5,7,'!#75ffff')
   t(424,1,0,6,33,black)
   t(427,1,0,4,30,'#066d78')
   for(let i=0;i<6;i++)t(219+5*i,1,0,2.7,44.5,i%4?ink:trim)
   for(let j=0;j<4;j++)t(363+j*7,1,0,3.7,37,ink)
   for(let i=0;i<3;i++)t(312,-53+i*4,0,2.4,18.8,i===2?metal:rubber,'y')
   both(s=>{
     t(316,0,s*47,5,16,black,'z')
     t(316,0,s*50,4,13,trim,'z')
     t(316,0,s*53,2,8,ink,'z',8,6)
     r(291,35,s*27,36,11,8,black)
     r(295,38,s*32,27,3,3,trim,.2)
   })
 }
}
 const model=done()
 if(gun.tier===0){
   // Every Common is unpainted. Preserve the contrast of the trim using neutral alloy shades.
   const metals=[.23,.52,.39,.22,.64,.34,.48]
   let phase=0
   for(const part of model.children){
     const mat=part.material,c=mat.color
     const v=mat.isMeshBasicMaterial?.68:Math.max(c.r,c.b,c.g)<.20?.048:(.19*c.r+.66*c.g+.15*c.b)*.67+metals[(phase++ + b)%7]*.25
     c.setRGB(v,v,v)
     if(mat.specular)mat.specular.setRGB(.22,.22,.22)
   }
 }
 finishRig(model,variant,!gun.tier,detailed,field?.coat)
 const bounds=new T.Box3().setFromObject(model),center=bounds.getCenter(new T.Vector3())
 for(const m of model.children)m.position.sub(center)
 model.userData={width:bounds.max.x-bounds.min.x,height:bounds.max.y-bounds.min.y,center,tip:new T.Vector3(tip+(mods.silencer?202:84),-96,0).sub(center)}
 // Distances behind the effect socket and radii of the visible end rings.
 model.userData.rims=mods.silencer?[[4.5,28],[26,32]]:[[5.5,size+1],[7,size+3]]
 model.userData.anchors={
   scope:new T.Vector3(312,mods.scope||ice?-12:-25,29).sub(center),
   silencer:new T.Vector3(tip+(mods.silencer?166:55),-96,size).sub(center),
   laser:new T.Vector3(body-80,-110,mods.laser?67:45).sub(center)
 }
 return model
}

export function droneModel(tier=0,kind='scout',ally=false,compact=false){
 const {plate:p,rect:r,tube:t,mirror:both,done}=kit(compact)
 const main=ally?droneBay[tier].color:({boss:'#fa33cc',medic:'#49ff8b',swift:'#ff466b',armor:'#4ccaff',pilot:'#ff5132'})[kind]||'#ff712f'
 const light='!'+main
 t(0,0,0,44,34,dark,'z',33,10)
 t(0,0,18,14,28,main,'z',25)
 t(0,0,25,8,22,ink,'z')
 t(0,0,30,6,17,light,'z',14)
 t(0,0,34,5,9,'!#fffcdd','z',8)
 r(-12,-35,4,24,10,40,white)
 r(-10,25,4,20,10,31,main)
 both(s=>{
  const poly=(a,z,w,c,b)=>p(a.map((n,i)=>i%2?n:n*s),z,w,c,b)
  poly([14,-31,26,-26,40,-13,35,14,16,30,25,7,25,-10],14,20,white,2)
  poly([28,-1,70,-34,84,-40,71,6,40,27,34,18],-1,20,dark,3)
  poly([33,-1,80,-37,70,-14,42,10],11,9,white,1)
  poly([42,11,70,-10,66,0,49,14],17,6,main,1)
  t(52*s,8,-2,10,16,alloy,'y')
  t(52*s,15,-2,6,11,light,'y')
  if(tier>=2||kind==='boss'){
   poly([38,-8,42,-38,55,-47,53,-18],-5,9,main,2)
   if(tier===4||kind==='boss')poly([43,19,74,13,66,30,38,38],-7,12,main,2)
  }
 })
 if(kind==='pilot'){
  r(-18,30,0,36,35,32,alloy,3)
  r(-15,37,15,30,12,10,light)
  r(-22,56,0,44,10,40,main)
  t(0,65,0,10,15,light,'y')
 }
 const rig=finishRig(done(),0,false,kind==='wing'&&!compact)
 if(kind==='wing'){
   const blade=new T.BoxGeometry(46,1.4,4)
   const finish=new T.MeshStandardMaterial({metalness:.62,roughness:.35,color:main})
   for(const side of [-1,1]){
     const rotor=new T.Mesh(blade,finish)
     rotor.name='rotor';rotor.position.set(side*55,46,-4)
     rig.add(rotor)
   }
 }
 return rig
}

// Volt Cat's articulated support gauntlet in first-person view.
export function gauntlet(gun,plasma,detail=true,coat){
 const {plate:p,rect:r,tube:t,mirror:both,done}=kit(!detail)
 const neon=gun.tier?'!'+plasma:'#818181',shell=gun.tier?'hsl('+gun.h+',88%,53%)':'#575757'
 t(-155,0,0,288,41,dark,'x',31,12)
 t(-207,0,0,150,53,ink,'x',41,12)
 for(const [x,l,radius,c] of [[-250,19,56,alloy],[-237,9,54,neon],[-91,19,46,alloy],[-75,8,44,neon],[-58,9,43,ink],[-43,14,41,shell],[-30,6,40,neon]]){
  t(x,0,0,l,radius,c,'x',radius,12)
 }
 r(-26,-33,0,60,70,64,dark,8)
 for(let i=0;i<4;i++){
  r(-19+i*14,-42+i,17,13,58,42,ink,2)
  r(-19+i*14,-45+i,21,12,19,35,i===0?shell:alloy,1)
 }
 both(s=>{
  p([-225,-31,-166,-44,-106,-27,-104,15,-156,46,-225,31],30*s,24,shell)
  p([-222,-26,-165,-33,-123,-25,-151,8,-127,17,-206,35],44*s,5,dark)
  p([-214,8,-153,-22,-173,-3,-139,-13,-197,20,-179,3],48*s,4,neon,0)
 })
 p([-231,-39,-213,-55,-150,-54,-100,-38,-123,-20,-198,-19],0,59,white)
 r(-203,-57,0,78,5,28,dark,1)
 r(-198,-58,0,65,4,17,neon,.5)
 return finishRig(done(),0,false,detail,coat)
}
