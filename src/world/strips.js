import {Box3,Frustum,Matrix4,Vector3} from 'three'

// Keep one indexed draw per material. Order the static triangles into strips
// once, then trim the two ends for each camera. No per-frame buffer uploads.
// Bounds include all three vertices, even for a triangle crossing many strips.
export function stripRanges(geometry,width=8) {
 const {position}=geometry.attributes,index=geometry.index.array
 const extent=geometry.boundingBox.getSize(new Vector3())
 const axis=extent.x>extent.z*1.4?'x':'z'
 const strips=new Map(),a=new Vector3(),b=new Vector3(),c=new Vector3()
 for(let i=0;i<index.length;i+=3){
   a.fromBufferAttribute(position,index[i])
   b.fromBufferAttribute(position,index[i+1])
   c.fromBufferAttribute(position,index[i+2])
   const cell=Math.floor((a[axis]+b[axis]+c[axis])/(3*width))
   if(!strips.has(cell))strips.set(cell,{box:new Box3(),indices:[]})
   const s=strips.get(cell)
   s.box.expandByPoint(a).expandByPoint(b).expandByPoint(c)
   s.indices.push(index[i],index[i+1],index[i+2])
 }
 let offset=0
 const spans=[]
 for(const key of [...strips.keys()].sort((a,b)=>a-b)){
   const {box,indices}=strips.get(key)
   index.set(indices,offset)
   spans.push({box,start:offset,end:offset+=indices.length})
 }
 geometry.index.needsUpdate=true
 const matrix=new Matrix4(),frustum=new Frustum()
 return (camera,world)=>{
   matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(world)
   frustum.setFromProjectionMatrix(matrix,camera.coordinateSystem,camera.reversedDepth)
   let start=0,end=spans.length-1
   while(start<=end&&!frustum.intersectsBox(spans[start].box))start++
   while(end>start&&!frustum.intersectsBox(spans[end].box))end--
   if(start>end)geometry.setDrawRange(0,0)
   else geometry.setDrawRange(spans[start].start,spans[end].end-spans[start].start)
 }
}

export function cullStatic(mesh) {
 const g=mesh.geometry
 if(!g.index||g.index.count<9000||mesh.material.transparent||g.groups.length)return
 const trim=stripRanges(g)
 mesh.onBeforeRender=(_renderer,_scene,camera)=>trim(camera,mesh.matrixWorld)
 const shadow=mesh.onBeforeShadow
 mesh.onBeforeShadow=function(renderer,obj,camera,light,geometry,depth,group){
   shadow.call(this,renderer,obj,camera,light,geometry,depth,group)
   trim(light,mesh.matrixWorld)
 }
}
