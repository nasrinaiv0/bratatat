import * as T from 'three'
import {batch,half,sides} from './shapes.js'

// Civilian traffic occupies distant lanes only. It has no hit volumes, radar
// markers or combat logic. Each family shares a single instanced draw call.
function shell(copter,night) {
 const skin=night?'#3d3a5b':'#636583',shadow=night?'#221f39':'#3d4359'
 const rim=night?'#a28aa8':'#cbced8',engine='#9ad9ec'
 const parts=batch(({box,pipe,fin,ball})=>{
  if(copter){
   box(0,.01,0,1.16,.47,1.48,skin,.12)
   box(0,-.25,-.07,.83,.33,1.12,shadow,0)
   box(0,.25,0,.97,.075,1.23,rim,0)
   box(0,.025,.767,.86,.13,.1,engine,0)
   for(const s of sides){
    box(s*.49,-.51,0,.074,.64,.076,shadow,0,-s*.32)
    box(s*.59,-.8,.064,.1,.085,1.033,shadow,0)
    for(const z of sides){
     box(s*.94,.15,z*.77,1.77,.139,.22,skin,0,s*.095,0,-s*z*.47)
     pipe(s*1.68,.242,z*1.169,.274,.217,.47,shadow,0,0,8)
     pipe(s*1.68,.491,z*1.169,.754,.754,.056,rim,0,0,12)
    }
   }
  }else{
   ball(0,.14,.1,1.68,.965,5.82,skin,0,10)
   ball(0,.405,1.38,1.412,.771,2.5,shadow,0,10)
   box(0,.026,2,.77,.14,.75,engine,0)
   box(0,-.23,-.34,1.11,.26,4.15,shadow,0)
   for(const s of sides){
    fin(0,.136,0,[[.29,1.15],[3.75,-1.24],[4.2,-1.93],[3.2,-1.95],[.39,-.79]].map(([x,y])=>[s*x,y]),.155,skin,0,half,0,0)
    fin(s*.72,.32,-1.97,[[-.48,0],[-.71,1.12],[-.38,1.17],[.42,.54],[.88,0]],.123,shadow,-s*.235,0,half,0)
    pipe(1.56*s,.02,-.64,.381,.44,2.99,shadow,0,half,9)
    pipe(1.56*s,.02,-2.16,.34,.32,.14,engine,0,half,8)
    pipe(1.56*s,.02,-.54,.412,.424,1.87,skin,0,half,9)
    box(.721*s,.36,.175,.1,.1,2.17,rim,0)
   }
  }
 })
 const geometry=parts.children[0].geometry
 parts.children[0].material.dispose()
 return geometry
}

function beacon(count){
 const positions=new T.BufferAttribute(new Float32Array(count*3),3)
 const colors=new T.BufferAttribute(new Float32Array(count*3),3)
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',positions)
 geometry.setAttribute('color',colors)
 const material=new T.ShaderMaterial({
   vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   uniforms:{size:{value:1}},
   vertexShader:`varying vec3 light;
    uniform float size;
    void main(){
      vec4 v=modelViewMatrix*vec4(position,1.);
      light=color;gl_Position=projectionMatrix*v;
      gl_PointSize=clamp(size*145./max(1.,-v.z),2.,size*2.);
    }`,
   fragmentShader:`varying vec3 light;
     void main(){
       float d=length(gl_PointCoord-vec2(.5))*2.;
       float halo=.56*exp(-5.*d)+.8*(1.-smoothstep(.025,.255,d));
       gl_FragColor=vec4(light,halo);
     }`
 })
 const points=new T.Points(geometry,material)
 points.frustumCulled=false
 points.renderOrder=5
 return {points,positions,colors,material}
}

export function airspace({city,light='sunset',simple=false}={}){
 const group=new T.Group(),night=light==='sunset'||light==='night'
 const lobby=!city
 const lanes=[
  // kind, normalized starting offset, altitude, view depth, travel time, width
  [0,.808,.495,114,38,.078],
  [1,.197,.361,92,36,.044],
  [0,.17,.567,180,-66,.031],
  [1,.759,.407,147,64,.025],
  [0,.421,.21,202,81,.026],
  [1,.85,.328,170,93,.017],
  [0,.314,.489,242,-100,.018]
 ].slice(0,simple?3:lobby?7:6)
 const meshes=[0,1].map(kind=>{
   const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.FrontSide})
   const mesh=new T.InstancedMesh(shell(kind,night),mat,lanes.filter(row=>row[0]===kind).length)
   mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   group.add(mesh)
   return mesh
 })
 const lamps=beacon(lanes.length*2);group.add(lamps.points)
 const dummy=new T.Object3D(),pos=new T.Vector3()
 const yaw=city?.yaw||0
 const radarX=city?.x||0,radarZ=-(city?.z||0)
 const camera=lobby?new T.PerspectiveCamera(46,2,.1,400):null
 const row=[0,0]
 function update(ms,aspect=2,pixelRatio=1){
   const t=ms*.001
   if(camera&&aspect!==camera.aspect){camera.aspect=aspect;camera.updateProjectionMatrix()}
   row[0]=row[1]=0
   lamps.material.uniforms.size.value=(lobby?8:6.5)*pixelRatio
   for(let i=0;i<lanes.length;i++){
     const [kind,offset,y,depth,period,width]=lanes[i],wave=t*.45+i*2.7
     const sign=Math.sign(period),phase=((offset+t/period)%1+1)%1
     if(lobby){
       const x=kind?offset+(i%2===0?.06:.039)*Math.sin(t*.133+i*2.9):phase
       const d=depth+Math.sin(wave*.19)*18
       const viewHeight=d*.849
       const sc=kind?1:Math.min(1,Math.max(.01,Math.min(x-.065,.935-x)/.081))
       dummy.scale.setScalar(width*viewHeight*Math.min(2.16,aspect)/(kind?4.7:6.92)*sc)
       dummy.position.set((x-.5)*viewHeight*aspect,(.5-y+Math.sin(wave*.62)*(kind?.018:.034)+Math.cos(wave*2)*.003)*viewHeight,-d)
       dummy.rotation.set(kind?-.13:-.014,kind?.33+Math.sin(wave*.44)*.52:1.14*sign+.106*Math.cos(wave*.38),
         (kind?.11:.076)*Math.sin(wave)+(kind?0:.046),'YXZ')
     }else{
       const az=yaw+i*1.047+(kind?.21*Math.sin(t*.15):Math.PI*2*t/period)
       const span=depth+Math.sin(wave*.23)*15
       dummy.position.set(radarX+Math.sin(az)*span,kind?29+i*6+Math.sin(wave)*2:42+i*3+Math.sin(wave*.3)*4,radarZ-Math.cos(az)*span)
       dummy.rotation.set(.036,half*sign-az,.142*Math.sin(wave*.8),'YXZ')
       dummy.scale.setScalar(kind?.971:1.72)
     }
     dummy.updateMatrix()
     meshes[kind].setMatrixAt(row[kind]++,dummy.matrix)
     for(let j=0;j<2;j++){
       const s=j?1:-1
       pos.set((kind?1.68:1.56)*s,kind?.25:.02,kind?1.18:-2.28).applyMatrix4(dummy.matrix)
       const pulse=(t*.83+i*.61)%1
       const intensity=(j&&pulse>.86?2.43:j?.38:1)*Math.min(1,dummy.scale.x)
       lamps.positions.setXYZ(i*2+j,pos.x,pos.y,pos.z)
       lamps.colors.setXYZ(i*2+j,intensity*(j?1:.52),intensity*(j?.21:.94),intensity*(j?.19:1))
     }
   }
   for(const mesh of meshes)mesh.instanceMatrix.needsUpdate=true
   lamps.positions.needsUpdate=lamps.colors.needsUpdate=true
 }
 return {group,update,camera}
}
