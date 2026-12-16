import * as T from 'three'

// Compact instrument on the unpainted arcade prop. One unlit quad with a
// small backing store. Repaint only when the simulation changes the count.
export function chargeDisplay(model,capacity){
 const screen=document.createElement('canvas')
 screen.width=96;screen.height=56
 const ctx=screen.getContext('2d',{alpha:false})
 const map=new T.CanvasTexture(screen)
 map.colorSpace=T.SRGBColorSpace
 const glass=ctx.createLinearGradient(0,0,18,56)
 for(const [at,color] of [[0,'#44525a'],[.44,'#1d3037'],[.46,'#0d1a1d'],[1,'#19282e']])
   glass.addColorStop(at,color)
 const face=new T.Mesh(new T.PlaneGeometry(37,22),new T.MeshBasicMaterial({map}))
 face.name='Cell gauge'
 face.rotation.y=-Math.PI/2
 face.position.set(279,-25,0).sub(model.userData.center)
 model.add(face)
 return function paint(count){
   if(paint.value===count)return
   paint.value=count
   ctx.fillStyle=glass
   ctx.fillRect(0,0,96,56)
   ctx.fillStyle=count<=3?'#ff794e':'#bcfffa'
   ctx.font='bold 42px monospace'
   ctx.fillText(String(count).padStart(2,'0'),6,42)
   const lit=Math.ceil(count/capacity*5)
   for(let i=0;i<5;i++){
     ctx.fillStyle=i>=lit?'#34444a':count<=3?'#ff794e':'#ecca77'
     ctx.fillRect(65,40-i*8,21,5)
   }
   map.needsUpdate=true
 }
}
