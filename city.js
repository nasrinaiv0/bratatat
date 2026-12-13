import {weather} from './src/rendering/weather.js'
import {airspace} from './airspace.js'
import * as T from 'three'
import {batch,half} from './shapes.js'
import {randomizer,texture,atmospheres,floor,sky,paintGround,blocks,decor} from './streets.js'

function ocean(city,palette,economy,climate){
 const rand=randomizer(669)
 const world=new T.Group()
 const material=new T.ShaderMaterial({
   uniforms:{t:{value:0},...climate.u},
   vertexShader:`varying vec3 world;
    void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
   fragmentShader:`varying vec3 world;uniform float t,night,wet;uniform vec3 horizon,sun,top,beam;
   void main(){
     vec2 p=world.xz;
     float ridge=sin(p.x*1.23+p.y*.49+t)*.39+sin(p.y*.61-t*1.11)*.36+cos(p.x*.45+p.y*1.23+t*1.3)*.35;
     vec3 ray=normalize(world-cameraPosition);
     vec3 n=normalize(vec3(ridge*.061,1.,cos(p.x*.89+p.y*1.5+t)*.041));
     vec3 reflected=reflect(ray,n);
     float shine=pow(max(dot(reflected,sun),0.),142.);
     float fresnel=pow(1.-clamp(dot(-ray,n),0.,1.),4.);
     vec3 sky=mix(horizon,top,smoothstep(.04,.75,reflected.y));
     vec3 col=mix(vec3(.085,.28,.43),vec3(.24,.57,.66),.56+ridge*.36);
     col*=1.-night*.84;
     col=mix(col,sky,.18+.61*fresnel)+beam*shine*(1.79+ridge*.34);
     col+=beam*smoothstep(.81,1.,ridge)*(.14+shine);
     gl_FragColor=vec4(mix(col,horizon,smoothstep(80.,385.,distance(world,cameraPosition))),1.);
     #include <colorspace_fragment>
   }`
 })
 const water=new T.Mesh(new T.PlaneGeometry(1280,1280),material)
 water.rotation.x=-half;water.position.y=floor-7.8;world.add(water)
 const bridge=batch(({box,pipe,fin,ball})=>{
   box(0,floor-.39,0,12.86,.76,343,'#726b7c',0)
   box(0,floor+.009,0,12.7,.025,343,'#4b4d67',0)
   for(let i=-166;i<166;i+=4.25){
    for(const s of [-1,1])box(s*2.65,floor+.034,i,.099,.021,2.2,'#eee4d7',0)
   }
   for(const s of [-1,1]){
     box(.11*s,floor+.041,0,.078,.018,342,'#ffe285',0)
     box(4.99*s,floor+.041,0,.125,.018,342,'#fff4dd',0)
     box(5.57*s,floor+.084,0,1.01,.17,342,'#a59aa6',0)
     box(s*6.12,floor+.38,0,.29,.76,342,'#e9d9d5',0)
     for(let h=0;h<2;h++)box(s*6.12,floor+.83+h*.28,0,.09,.078,342,h?'!#ffc586':'#615683',0)
     for(let i=-170;i<171;i+=economy?6.8:3.4){
      box(6.12*s,floor+.9,i,.105,.41,.118,'#897f8a',0)
      box(5.96*s,floor+.57,i,.03,.13,1.63,i%2?'#444961':'#edc14c',0)
     }
     for(let i=-163;i<=163;i+=18){
       const x=5.81*s
       pipe(x,floor+3.15,i,.048,.1,6.3,'#484e72',0,0,8)
       box(x,floor+.57,i,.27,1.15,.28,'#6c7594',0)
       box(x-s*.63,floor+6.54,i,1.55,.086,.116,'#463d61',0,-.32*s)
       box(x-s*1.51,floor+6.78,i,.73,.106,.225,'#51526b',0)
       box(x-s*1.51,floor+6.72,i,.6,.055,.202,'!#fff1b4',0)
       box(x-s*.27,floor+4.83,i,.49,1.44,.065,s===1?'#8534d2':'#e94375',0)
       box(x-s*.27,floor+4.83,i,.13,.64,.079,'!#faffb7',0,-.4)
     }
   }
   for(let z=-163;z<=166;z+=24){
    box(0,floor-4.34,z,3.8,7.76,1.86,'#646682',0)
    box(0,floor-.96,z,11.6,.67,2.48,'#8d8799',0)
    for(const s of [-1,1])box(3.14*s,floor-2.32,z,4.9,1.39,2.1,'#9b98af',0,s*.63)
   }
   for(let i=0;i<5;i++){
     box(0,floor+.05,-23-i*.68,10.11,.02,.21,'#fff4cf',0)
     box(0,floor+.05,23+i*.68,10.11,.02,.21,'#fff4cf',0)
   }
   // Animated transition to the coast uses the full pier spans and shoreline.
   for(const s of [-1,1]){
     ball(0,floor-12,s*268,630,19,270,'#467c5c',0,27)
     for(let j=0;j<(economy?35:77);j++){
       const x=(rand()-.5)*350,z=s*(192+rand()*80),h=6+rand()*44
       box(x,floor+h*.5-9,z,6+rand()*11,h,9,rand()>.48?'#425077':'#87799e',0)
     }
   }
   for(let j=0;j<38;j++){
    const angle=j*.42
    const radius=238+rand()*105
    pipe(Math.sin(angle)*radius,-7,Math.cos(angle)*radius,rand()*16+2,74,rand()*90+20,j%2?'#635a88':'#876f9b',0,0,11)
   }
 })
 bridge.rotation.y=-city.yaw
 world.add(bridge)
 const boats=[]
 for(let i=0;i<(economy?3:8);i++){
   const hull=batch(({box,pipe})=>{
    box(0,0,0,1.8,.48,5.86,'#f1e9e5',.2)
    box(0,.46,.24,1.6,.73,2.09,i%2?'#327da4':'#ef6744',.15)
    box(0,.76,.13,1.5,.51,1.8,'#454278',.06)
    box(0,1.07,.2,1.8,.15,2.13,'#fff5e3',.06)
    pipe(.56,1.68,.68,.045,.045,2.2,'#feccaa')
   })
   hull.position.set((i%2?1:-1)*(21+rand()*71),floor-7.65,(rand()-.5)*98)
   world.add(hull);boats.push(hull)
 }
 return {world,animate(t){
   material.uniforms.t.value=t*.00061
   boats.forEach((boat,i)=>{
    boat.rotation.z=.051*Math.sin(t/1350+i)
    boat.rotation.y=city.yaw+Math.sin(i)*.54
    boat.position.y=floor-7.68+.1*Math.sin(t/480+i)
   })
 }}
}

function banner(city){
 const sign=texture(512,(c,n)=>{
   c.fillStyle='#161c3a';c.fillRect(0,0,n,n)
   const hue=city.bridge?'#c4ff5f':'#90f4ff'
   c.fillStyle='#3e3694';c.fillRect(8,15,496,482)
   c.textAlign='center';c.fillStyle=hue;c.font='bold 63px sans-serif'
   c.fillText(city.label.toUpperCase(),256,140,420)
   c.fillStyle='white';c.font='italic 900 90px sans-serif'
   c.fillText(city.area.toUpperCase(),256,290,450)
   c.fillStyle=hue
   c.fillRect(56,366,400,13);c.fillRect(102,416,308,13)
 },false)
 const post=new T.Group()
 const head=new T.Mesh(new T.PlaneGeometry(5.08,1.66),new T.MeshBasicMaterial({map:sign,side:T.DoubleSide}))
 head.position.y=3.32;post.add(head)
 post.add(batch(({box})=>{
  for(const s of [-1,1])box(s*2.4,.97,-.11,.116,5.3,.15,'#414967',0)
  box(0,3.32,-.092,5.24,1.79,.132,'#23233c',0)
 }))
 post.rotation.y=-city.yaw
 post.position.set(city.x+Math.sin(city.yaw)*20,0,-city.z-Math.cos(city.yaw)*20)
 return post
}

export function cityModel(city,scene,quality,renderer,prefs){
 const palette=atmospheres[city.light],night=city.light==='night'
 const terrain=new T.Group()
 const initial=city.light==='dawn'?'golden':city.light
 const climate=weather(scene,terrain,renderer,quality,initial)
 const traffic=airspace({city,light:city.light,simple:quality.economical})
 terrain.add(traffic.group)
 const sea=city.bridge?ocean(city,palette,quality.economical,climate):null
 if(sea)terrain.add(sea.world)
 else{
  terrain.add(paintGround(city,palette,city.x,city.z,311,quality.economical))
  terrain.add(blocks(city,palette))
  terrain.add(decor(city))
 }
 terrain.add(banner(city))
 terrain.traverse(obj=>{
   if(obj.isMesh&&obj.material.isMeshPhongMaterial){
     obj.castShadow=obj.receiveShadow=true
   }
 })
 scene.add(terrain)
 return {terrain,climate,dispose(){climate.destroy()},animate(p,t,g){
  climate.update(p,g.t,prefs.weather==='local'||!prefs.weather?initial:prefs.weather)
  traffic.update(t)
  sea?.animate(t)
 }}
}

