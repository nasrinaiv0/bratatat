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
 const climate=weather(scene,terrain,renderer,quality,city.urban.weather)
 const damage=incidents(city,origin,quality,climate,prefs.motion)
 const display=displayWall(origin,city.urban,gunById,quality)
 const materials=cityMaterials(climate,quality)
 const traffic=streetTraffic(city,origin,quality,climate)
 const grove=vegetation(city.urban,origin,quality,climate)
 const stream=zoneStream(city,origin,quality,materials.decorate)
 const flights=airspace({city,light:city.light,simple:quality.economical})
 terrain.add(flights.group)
 origin.add(signs(city.urban))
 return {
   terrain,climate,stream,
   get status(){return stream.status},
   animate(p,t,g){
     climate.update(p,g.t,prefs.weather==='local'||!prefs.weather?city.urban.weather:prefs.weather)
     stream.update(p,g.t)
     grove.update(p,g.t)
     damage.update(g)
     display(p)
     traffic.update(p,g,g.t)
     materials.update()
     flights.update(t)
   },
   dispose(){
     damage.dispose()
     stream.dispose()
     grove.dispose()
     traffic.dispose()
     climate.destroy()
     materials.clear()
   }
 }
}
