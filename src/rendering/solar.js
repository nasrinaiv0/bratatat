// NOAA fractional-year approximation. Clock in Philippine Standard Time.
// World axes are east (+x), altitude (+y), and south (+z).
const rad = Math.PI / 180
const coordinates = {bgc:[121.0512362,14.55055],davao:[125.6098259,7.06933],bucana:[125.6071839,7.04731]}
export function sunAt(city,hour,day=80){
 const [longitude,latitude]=city.center||coordinates[city.city]||coordinates.davao
 const angle=2*Math.PI/365*(day-1+(hour-12)/24)
 const c=Math.cos,s=Math.sin
 const equation=229.18*(.000075+.001868*c(angle)-.032077*s(angle)-.014615*c(2*angle)-.040849*s(2*angle))
 const dec=.006918-.399912*c(angle)+.070257*s(angle)-.006758*c(2*angle)+.000907*s(2*angle)-.002697*c(3*angle)+.00148*s(3*angle)
 const h=rad*(15*(hour-12)+equation/4+longitude-120)
 const lat=latitude*rad
 const x=-c(dec)*s(h)
 const y=s(lat)*s(dec)+c(lat)*c(dec)*c(h)
 const z=s(lat)*c(dec)*c(h)-c(lat)*s(dec)
 return {x,y,z,altitude:Math.asin(Math.min(1,Math.max(-1,y))),azimuth:Math.atan2(x,-z)}
}
export function phaseAt(city,t,day=80){
 const hour=(5+t/20000)%24
 const dir=sunAt(city,hour,day)
 const altitude=dir.altitude/rad
 const stages=[[-8,'night'],[-4,'blue'],[.5,'dawn'],[5,'sunset'],[14,'golden'],[38,'day']]
 let i=1
 while(i<stages.length-1&&altitude>stages[i][0])i++
 const [lo,from]=stages[i-1], [hi,to]=stages[i]
 return {hour,dir,from,to,f:Math.max(0,Math.min(1,(altitude-lo)/(hi-lo)))}
}
export function saturation(wet,rain,dt){
 // Fast intake, much slower evaporation. Stable under variable frame times.
 const rate=rain>wet?.72:.058
 return rain+(wet-rain)*Math.exp(-dt*rate)
}
