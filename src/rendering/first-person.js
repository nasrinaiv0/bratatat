import {Vector3} from 'three'

// The hand scene has a separate camera. Project the same CSS pixel through
// that lens, then point the model's local +X axis at it. Pose animation moves
// the pivot, so the projected centre line stays on the reticle through recoil.
export function viewRig(){
 const pivot=new Vector3(),axis=new Vector3(),radial=new Vector3(),offset=new Vector3()
 const exit=new Vector3(),edge=new Vector3()
 return (model,camera,width,height,x,y,pose)=>{
   const {tip,rims}=model.userData
   const k=model.scale.x,plane=3.65
   pivot.set(pose.x,pose.y,pose.z)
   const m=camera.projectionMatrix.elements
   axis.set((2*x/width-1)*plane/m[0],(1-2*y/height)*plane/m[5],-plane).sub(pivot).normalize()
   model.rotation.set(pose.roll,Math.atan2(-axis.z,axis.x),Math.asin(axis.y),'YZX')
   offset.set(0,tip.y,tip.z).multiplyScalar(k).applyQuaternion(model.quaternion)
   model.position.copy(pivot).sub(offset)
   model.updateMatrixWorld()
   exit.copy(pivot).addScaledVector(axis,k*tip.x)
   // Clip the 2D beam to the visible lip of the 3D housing. A fixed screen
   // offset crosses the side of the model when the loadout or lens changes.
   radial.copy(axis).multiplyScalar(pivot.dot(axis)).sub(pivot).normalize()
   let sx=exit.x/-exit.z,sy=exit.y/-exit.z
   const tx=(2*x/width-1)/m[0],ty=(1-2*y/height)/m[5]
   for(const [back,radius] of rims){
     edge.copy(exit).addScaledVector(axis,-back*k).addScaledVector(radial,radius*k)
     const ex=edge.x/-edge.z,ey=edge.y/-edge.z
     if((ex-sx)*(tx-sx)+(ey-sy)*(ty-sy)>0){
       if((ex-tx)*(tx-sx)+(ey-ty)*(ty-sy)>0){sx=tx;sy=ty;break}
       sx=ex;sy=ey
     }
   }
   return {x:(1+sx*m[0])*width*.5,y:(1-sy*m[5])*height*.5,exit}
 }
}
