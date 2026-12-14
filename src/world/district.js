import {cityScreens} from './marquees.js'
import {surfaceEvents} from '../rendering/spray.js'
import {planar} from '../rendering/planar.js'
import {waterBody} from '../rendering/hydro.js'
import {incidents} from '../rendering/incident.js'
import {displayWall} from '../shops/displays.js'
import * as T from 'three'
import {streetTraffic} from '../traffic/render.js'
import {vegetation} from './kit.js'
import {weather} from '../rendering/weather.js'
import {cityMaterials,signs} from '../rendering/urban-materials.js'
import {zoneStream} from './stream.js'
import {airspace} from '../../airspace.js'

export function urbanModel(city,scene,renderer,quality,prefs,gunById){
 const terrain=new T.Group()
 const origin=new T.Group()
 origin.position.y=-1.72
 terrain.add(origin)
 scene.add(terrain)
 const climate=weather(scene,terrain,renderer,quality,city.urban.weather,city)
 const damage=incidents(city,origin,quality,climate,prefs.motion)
 const display=displayWall(origin,city.urban,gunById,quality)
 const mirror=planar(scene,renderer,quality,climate)
 const pond=waterBody(quality,climate,mirror,city)
 terrain.add(pond.mesh)
 const materials=cityMaterials(climate,quality,city,mirror)

 const traffic=streetTraffic(city,origin,quality,climate,materials.lighting)
 const screens=cityScreens(city,origin,quality,climate,prefs)
 const grove=vegetation(city,origin,quality,climate,prefs.motion)
 const effects=surfaceEvents(city,origin,climate,quality,renderer,prefs,grove.impact)
 const stream=zoneStream(city,origin,quality,materials.decorate)
 const flights=airspace({city,light:city.light,simple:quality.economical})
 terrain.add(flights.group)
 origin.add(signs(city.urban))
 const frustum=new T.Frustum(),viewProjection=new T.Matrix4(),bounds=new T.Sphere()
 const onScreen=(x,z,r,y=1)=>{
   bounds.center.set(x,y-1.72,-z)
   bounds.radius=r
   return frustum.intersectsSphere(bounds)
 }
 return {
   terrain,climate,stream,mirror,effects,screens,
   reflect(cam,t){
     const pt=pond.mesh.position
     const nearby=cam.position.distanceTo(pt)<24&&onScreen(pt.x,-pt.z,5.6)
     const y=nearby?pt.y:climate.u.wet.value>.1?-1.705:NaN
     mirror.capture(cam,t,y,[pond.mesh])
   },
   lighting:materials.lighting,
   get hasRides(){return traffic.loaded},
   get status(){return stream.status},
   animate(p,t,g,camera,events){
     camera.updateMatrixWorld()
     frustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
     climate.update(p,g.t,prefs.weather==='local'||!prefs.weather?city.urban.weather:prefs.weather)
     pond.update()
     effects.update(p,g,events)
     stream.update(p,g.t)
     screens?.update(p,g.t)
     grove.update(p,g.t,onScreen,camera.rotation.y,g.flow?.cars)
     damage.update(g)
     display(p)
     traffic.update(p,g,g.t,onScreen)
     materials.update(g.t)
     flights.update(t)
   },
   dispose(){
     damage.dispose()
     stream.dispose()
     screens?.dispose();grove.dispose()
     traffic.dispose()
     mirror.dispose()
     climate.destroy()
     materials.clear()
   }
 }
}
