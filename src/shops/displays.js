import * as T from 'three'
import {blaster} from '../../models.js'
import {release} from '../world/stream.js'

// The wall mounts use the same seven original procedural models as the
// armory. Keep only a near display resident. The shelf is empty off camera.
export function displayWall(root,urban,gunById,quality){
 const shop=urban.shops.find(s=>s.type==='supply')
 let rack
 if(!shop)return ()=>{}
 const [x,z]=shop.at
 function create(){
   rack=new T.Group()
   rack.position.set(x,.144,-z);rack.rotation.y=shop.angle
   for(let n=0;n<4;n++){
     const display=blaster(gunById([0,2,3,5][n]),{},false)
     display.rotation.z=.085
     display.scale.setScalar(1.73/display.userData.width)
     display.position.set(-5.65+3.25*(n%2),1.09+1.07*(n>>1),-5.084)
     rack.add(display)
   }
   root.add(rack)
 }
 return p=>{
   const d=Math.hypot(p.x-x,p.z+z)
   if(d<12&&!rack)create()
   if(!rack)return
   rack.visible=d<(quality.economical?9:11)&&p.y<4.37
   if(d>35){root.remove(rack);release(rack);rack=null}
 }
}
