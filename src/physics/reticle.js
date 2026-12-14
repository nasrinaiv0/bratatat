// Coordinates in this module are game space (+Z forward) and CSS pixels.
// The WebGL world camera, HUD and input must use the same vertical FOV.
export const verticalFov=55
const tangent=Math.tan(verticalFov*Math.PI/360)
export const focalPixels=(height,zoom)=>height*zoom/(2*tangent)
export const zoomFov=zoom=>2*Math.atan(tangent/zoom)*180/Math.PI

export function screenRay(x,y,width,height,focal,pitch){
 const right=(x-width*.5)/focal,up=(height*.5-y)/focal
 const c=Math.cos(pitch),s=Math.sin(pitch),forward=c-up*s
 return {off:Math.atan2(right,forward),up:Math.atan2(up*c+s,Math.hypot(right,forward))-pitch}
}

// Return the first contact on a single simulation segment. Infinity means no
// intersection, including when the entire target is behind the start.
export function entry(a,dx,dy,dz,b,r){
 const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z
 const gap=x*x+y*y+z*z-r*r
 if(gap<=0)return 0
 const dot=x*dx+y*dy+z*dz
 if(dot<=0)return Infinity
 const discriminant=dot*dot-(dx*dx+dy*dy+dz*dz)*gap
 if(discriminant<0)return Infinity
 const u=gap/(dot+Math.sqrt(discriminant))
 return u<=1?u:Infinity
}
export const at=(a,dx,dy,dz,u)=>({x:a.x+u*dx,y:a.y+u*dy,z:a.z+u*dz})
