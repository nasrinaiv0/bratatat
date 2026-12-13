import {clad} from './src/rendering/coast.js'
import * as T from 'three'
import {half,batch} from './shapes.js'
import {blocked} from './districts.js'
export const floor=-1.72
export const atmospheres={
 day:['#468bdc','#a1dafd','#ffeccd','#fff8de','#577889','#727d89','#759d62'],
 sunset:['#473d97','#dc8bb1','#ffcb95','#ffce9c','#54516b','#525069','#658356'],
 dawn:['#40568e','#7bb7ce','#ffd4b6','#f9cab3','#425164','#676b82','#599884'],
 night:['#0f1439','#2f3272','#9952a1','#aba0fa','#302b4a','#333556','#446159'],
}
export function randomizer(seed){
 let value=seed
 return ()=>{value=(Math.imul(value,1664525)+1013904223)>>>0;return value/4294967296}
}
export function texture(size,paint,wrap=true){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=size
 paint(canvas.getContext('2d'),size)
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 if(wrap)map.wrapT=map.wrapS=T.RepeatWrapping
 return map
}
export function sky(palette,night){
 const tex=texture(1024,(ctx,n)=>{
  const rand=randomizer(8038)
  const gr=ctx.createLinearGradient(0,0,0,n*.55)
  gr.addColorStop(0,'#141c47');gr.addColorStop(.44,palette[0]);gr.addColorStop(.77,palette[1]);gr.addColorStop(.94,palette[2]);gr.addColorStop(1,palette[4])
  ctx.fillStyle=gr;ctx.fillRect(0,0,n,n)
  if(night)for(let i=0;i<1100;i++){
   ctx.fillStyle=rand()>.35?'#ffffdd66':'#fff'
   ctx.fillRect(n*rand(),n*.48*rand(),1,1)
  }
  for(let i=0;i<92;i++){
   const x=n*rand(),y=n*(.285+rand()*.22)
   ctx.fillStyle=rand()<.4?'#fff5fc18':'#4223580c'
   for(let j=0;j<13;j++){
    ctx.beginPath();ctx.ellipse(x+(rand()-.5)*57,y+rand()*11,4+rand()*28,1+rand()*5,0,0,Math.PI*2);ctx.fill()
   }
  }
  ctx.save();ctx.translate(n*.302,n*.414);ctx.scale(.52,1)
  const sun=ctx.createRadialGradient(0,0,10,0,0,144)
  sun.addColorStop(0,'#fffbd5f7');sun.addColorStop(1,'#fff4d000')
  ctx.fillStyle=sun;ctx.fillRect(-154,-154,308,308)
  ctx.beginPath();ctx.arc(0,0,night?13:22,0,Math.PI*2);ctx.fillStyle='#fff8d9';ctx.fill()
  ctx.restore()
 },false)
 const mat=new T.MeshBasicMaterial({map:tex,side:T.BackSide,depthWrite:false,fog:false})
 const dome=new T.Mesh(new T.SphereGeometry(627,40,22),mat)
 dome.renderOrder=-50
 return dome
}
function path(ctx,pts){
 ctx.beginPath();ctx.moveTo(pts[0],-pts[1])
 for(let j=2;j<pts.length;j+=2)ctx.lineTo(pts[j],-pts[j+1])
}
export function paintGround(city,palette,centerX,centerZ,span,economy){
 const rand=randomizer(800)
 const map=texture(economy?1024:2048,(c,n)=>{
   const scale=n/span
   c.scale(scale,scale);c.translate(span/2-centerX,span/2+centerZ)
   c.fillStyle=palette[4];c.fillRect(-555,-555,1110,1110)
   c.fillStyle='#ffffff24';c.fillRect(-555,-555,1110,1110)
   c.fillStyle=palette[6]
   for(const park of city.parks){path(c,park);c.fill()}
   c.fillStyle='#347f9f'
   for(const water of city.water){path(c,water);c.fill()}
   c.lineJoin='round';c.lineCap='round'
   for(let pass=0;pass<4;pass++){
    for(const [w,coords] of city.roads){
     const walk=w<2
     if(pass===0){
       c.strokeStyle=walk?'#88928e':'#b2a6ab'
       c.lineWidth=walk?w+.29:w+2.5
     }else if(pass===1){
       if(walk)continue
       c.strokeStyle='#44465a';c.lineWidth=w+.46
     }else if(pass===2){
       if(walk)continue
       c.strokeStyle=palette[5];c.lineWidth=w
     }else{
       if(w<4.5)continue
       c.strokeStyle=w>6.2?'#ffe0a7':'#e1deee';c.lineWidth=.14
       c.setLineDash([1.75,2.35]);c.lineCap='butt'
     }
     path(c,coords);c.stroke()
    }
   }
   c.setLineDash([])
   for(const [width,pts] of city.roads){
     if(width<4.6||pts.length<4||rand()>.61)continue
     c.save();c.translate(pts[0],-pts[1])
     c.rotate(Math.atan2(pts[1]-pts[3],pts[2]-pts[0]))
     c.fillStyle='#f8f3ec91'
     for(let i=-width/2+.33;i<width/2-.31;i+=.7)c.fillRect(2.5,i,1.48,.32)
     c.restore()
   }
   for(const [height,pts] of city.blocks){
    c.fillStyle='#100e2b42'
    c.save();c.translate(Math.min(height*.26,5.6),Math.min(height*.21,6.3))
    path(c,pts);c.fill();c.restore()
    path(c,pts);c.lineWidth=.6;c.strokeStyle='#1a152753';c.closePath();c.stroke()
   }
   c.resetTransform()
   for(let i=0;i<20000;i++){
     c.fillStyle=rand()>.5?'#ffffff12':'#08062910'
     c.fillRect(n*rand(),n*rand(),rand()*6,rand()*2)
   }
 },false)
 const plane=new T.Mesh(new T.PlaneGeometry(span,span),new T.MeshLambertMaterial({map}))
 plane.receiveShadow=true
 plane.rotation.x=-half;plane.position.set(centerX,floor,-centerZ)
 return plane
}
function windows(city,tone){
 const night=city.light==='night'
 return texture(256,(c,n)=>{
   const rand=randomizer(297)
   c.fillStyle=night?'#494778':'#ccd4ee';c.fillRect(0,0,n,n)
   for(let x=0;x<4;x++)for(let y=0;y<4;y++){
     const a=x*64,b=y*64,lit=rand()<(night?.48:.139)
     const gr=c.createLinearGradient(a,b,a,b+64)
     gr.addColorStop(0,lit?'#ffce77':tone[0]);gr.addColorStop(1,lit?'#ffedd5':tone[1])
     c.fillStyle=gr
     const height=city.city==='bgc'?50:38
     c.fillRect(a+3,b+4,59,height)
     if(!lit){
       c.fillStyle='#fff8d529';c.fillRect(a+4,b+5,56,4)
       c.fillStyle='#191b493d';c.fillRect(a+3,b+4,58,6)
     }
     c.fillStyle='#353655a3';c.fillRect(a+34,b+4,2,height)
     c.fillStyle='#2421469a';c.fillRect(a,b+60,64,4)
   }
 })
}
// Batch extrusions by spatial cell so the camera can skip unseen neighborhoods.
export function blocks(city,palette,climate,quality){
 const group=new T.Group(),rand=randomizer(179)
 const tiles=new Map(),night=city.light==='night'
 const facades=new T.MeshPhongMaterial({shininess:38,specular:0x43484c,map:climate?null:windows(city,palette),side:T.DoubleSide,vertexColors:true})
 if(climate)clad(facades,climate,quality)
 const roofs=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
 const colors=['#eee8ff','#d2eeff','#ffc79f','#e9e1ff','#c4e4cf','#a2a8db','#f8c9e1']
 const tint=new T.Color()
 for(const [height,pts] of city.blocks){
   if(pts.length<6)continue
   const dx=pts[0]-city.x,dz=pts[1]-city.z
   const dist=Math.hypot(dx,dz)
   if(dist>237&&height<48)continue
   const cell=Math.floor(dx/62)+'-'+Math.floor(dz/62)
   if(!tiles.has(cell))tiles.set(cell,{wall:[],tint:[],uv:[],top:[],shade:[]})
   const mesh=tiles.get(cell)
   const h=floor+height
   const roof=[],color=colors[Math.floor(rand()*colors.length)]
   for(let i=0;i<pts.length;i+=2){
    const j=(i+2)%pts.length
    const a=pts[i],b=-pts[i+1],c=pts[j],d=-pts[j+1]
    const len=Math.hypot(c-a,d-b)
    roof.push(new T.Vector2(a,b))
    if(len===0)continue
    const u=Math.max(.25,Math.round(len/2)/4)
    const v=Math.max(.25,Math.round(height/2.55)/4)
    const light=.61+.42*Math.abs((c-a)*.45+(d-b)*.7)/len
    mesh.wall.push(a,floor,b,c,floor,d,c,h,d,c,h,d,a,h,b,a,floor,b)
    mesh.uv.push(0,0,u,0,u,v,u,v,0,v,0,0)
    tint.set(color).multiplyScalar(light)
    for(const shade of [.54,.54,1,1,1,.54])mesh.tint.push(tint.r*shade,tint.g*shade,tint.b*shade)
    if(dist<103&&len>2.5){
     tint.set(night?'#9f93f3':'#eedbc5').multiplyScalar(light)
     for(const item of [[a,h,b],[c,h,d],[c,h+.31,d],[c,h+.31,d],[a,h+.31,b],[a,h,b]]){
       mesh.top.push(...item);mesh.shade.push(tint.r,tint.g,tint.b)
     }
    }
   }
   const triangles=T.ShapeUtils.triangulateShape(roof,[])
   tint.set(night?'#3c3c62':'#878da2')
   for(const tri of triangles)for(const k of tri){
     mesh.top.push(roof[k].x,h,roof[k].y);mesh.shade.push(tint.r,tint.g,tint.b)
   }
 }
 for(const {wall,tint,uv,top,shade} of tiles.values()){
   for(const [array,colors,skin] of [[wall,tint,facades],[top,shade,roofs]]){
     if(!array.length)continue
     const g=new T.BufferGeometry()
     g.setAttribute('position',new T.Float32BufferAttribute(array,3))
     g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
     if(array===wall)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
     g.computeVertexNormals();g.computeBoundingSphere()
     const volume=new T.Mesh(g,skin)
     volume.castShadow=volume.receiveShadow=true
     group.add(volume)
   }
 }
 return group
}
export function decor(city){
 const rand=randomizer(15190)
 return batch(({box,pipe,ball,fin})=>{
   const tree=(x,z,palm=false)=>{
    const height=2+rand()*1.8
    pipe(x,floor+height/2,-z,.093,.16,height,'#58474a',0,0,6)
    if(palm){
     for(let i=0;i<7;i++){
      const a=i*Math.PI*2/7
      fin(x,floor+height,-z,[[0,.08],[.58,.5],[1.45,.46],[2.13,-.26],[1.48,.1],[.27,.07]],.41,i%2?'#347454':'#51a56a',0,0,a,0)
     }
    }else{
     ball(x,floor+height,-z,2.5,2.6,2.3,'#42855b',0,6)
     ball(x-.46,floor+height+.61,-z,1.99,1.9,2.1,'#6aab68',0,6)
    }
    box(x,floor+.132,-z,.86,.28,.83,'#85899d',0)
   }
   for(const park of city.parks){
     for(let i=0;i<park.length;i+=6){
       const x=park[i],z=park[i+1]
       if(Math.hypot(x-city.x,z-city.z)>82||rand()<.2)continue
       tree(x,z,rand()>.41)
     }
   }
   const placed=[]
   for(const [w,pts] of city.roads){
    if(w<3)continue
    for(let j=2;j<pts.length;j+=2){
     const x=pts[j-2],z=pts[j-1]
     const dx=pts[j]-x,dz=pts[j+1]-z,len=Math.hypot(dx,dz)
     if(!len)continue
     for(let d=4;d<=len;d+=12.8){
       const dir=rand()>.5?1:-1
       const px=x+dx*d/len+dz/len*(w*.5+1.02)*dir
       const pz=z+dz*d/len-dx/len*(w*.5+1.02)*dir
       const dist=Math.hypot(px-city.x,pz-city.z)
       if(dist>91||dist<7.5||blocked(city,px,pz)||placed.some(p=>Math.hypot(px-p.x,pz-p.z)<5.5))continue
       placed.push({x:px,z:pz})
       if(rand()>.37)tree(px,pz,city.city==='davao'||rand()>.73)
       else{
         pipe(px,floor+2.04,-pz,.045,.084,4.1,'#393857',0,0,7)
         box(px,floor+4.13,-pz,.71,.12,.16,'!#ffefbd',0)
         box(px+.19,floor+3.16,-pz,.4,1.08,.065,dir===1?'#614bef':'#e42971',0)
         box(px+.19,floor+3.11,-pz,.08,.48,.082,'!#9cfaf4',0,-.4)
       }
     }
    }
   }
 })
}

