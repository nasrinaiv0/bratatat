// The printed black QR square spans four deck units. Use only the active tag.
// Restrict skew and roll rather than inferring unsupported six-axis poses.
export function markerPose(location,w,h){
 const {topLeftCorner:a,topRightCorner:b,bottomRightCorner:c,bottomLeftCorner:d}=location
 const edges=[a,b,c,d].map((p,i)=>{
  const q=[b,c,d,a][i]
  return Math.hypot(p.x-q.x,p.y-q.y)
 })
 const side=edges.reduce((sum,n)=>sum+n,0)/4
 if(!Number.isFinite(side)||side<60||Math.min(...edges)<.83*Math.max(...edges)||
    Math.abs(Math.atan2(b.y-a.y,b.x-a.x))>.16||d.y<a.y)return null
 const cx=(a.x+b.x+c.x+d.x)/4,cy=(a.y+b.y+c.y+d.y)/4
 const x=(w/2-cx)*4/side,y=(cy-h/2)*4/side
 const depth=4*h/(2*side*Math.tan(55*Math.PI/360))
 if(depth<5||depth>28||Math.abs(x)>9||Math.abs(y)>6)return null
 // Invert the projective mapping from the unit square to the actual
 // four QR corners. Display smoothing must not change a corner miss.
 const bx=b.x-c.x,by=b.y-c.y,dx=d.x-c.x,dy=d.y-c.y
 const sx=a.x-b.x+c.x-d.x,sy=a.y-b.y+c.y-d.y
 const det=bx*dy-by*dx
 if(Math.abs(det)<1)return null
 const g=(sx*dy-sy*dx)/det,k=(bx*sy-by*sx)/det
 const px=w/2,py=h/2
 const ux=b.x-a.x+g*(b.x-px),uy=b.y-a.y+g*(b.y-py)
 const vx=d.x-a.x+k*(d.x-px),vy=d.y-a.y+k*(d.y-py)
 const scale=ux*vy-uy*vx
 if(Math.abs(scale)<1)return null
 const u=((px-a.x)*vy-(py-a.y)*vx)/scale
 const v=((py-a.y)*ux-(px-a.x)*uy)/scale
 const ray={x:4*(u-.5),y:4*(.5-v)}
 if(!Number.isFinite(ray.x)||!Number.isFinite(ray.y))return null
 return {x,y,z:12-depth,yaw:0,pitch:0,ray}
}

// Decode a smaller window after acquiring a known tag. The full-size image
// coordinates remain the sole reference for perspective and the aim ray.
const corners=['topLeftCorner','topRightCorner','bottomRightCorner','bottomLeftCorner']
export function tagWindow(location,w,h){
 const xs=corners.map(k=>location[k].x),ys=corners.map(k=>location[k].y)
 const pad=Math.ceil(Math.max(52,Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys))*.8)
 const x=Math.max(0,Math.floor(Math.min(...xs))-pad)
 const y=Math.max(0,Math.floor(Math.min(...ys))-pad)
 return {x,y,width:Math.min(w,Math.ceil(Math.max(...xs))+pad)-x,
   height:Math.min(h,Math.ceil(Math.max(...ys))+pad)-y}
}
export function frameCorners(location,x,y){
 const result={}
 for(const name of corners)result[name]={x:location[name].x+x,y:location[name].y+y}
 return result
}
