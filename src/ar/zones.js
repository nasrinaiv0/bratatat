// Coordinates and marker strings never enter room state or snapshots.
// Group camera rooms need only a boundary. A tag duel also needs a pair.
export function zones(config=[]){
 if(!Array.isArray(config)||config.some(z=>!z||!valid(z)||!Number.isFinite(z.radius)||z.radius<10||z.radius>500||
   z.tags!==undefined&&(!Array.isArray(z.tags)||z.tags.length!==2||z.tags.some(tag=>typeof tag!=='string'||!/^BR1-[a-zA-Z0-9_-]{16,48}$/.test(tag)))))throw Error('Invalid AR_ZONES configuration')
 const tags=config.flatMap(z=>z.tags||[])
 if(new Set(tags).size!==tags.length)throw Error('Duplicate venue tag')
 return config
}
const valid=f=>Number.isFinite(f.lat)&&Math.abs(f.lat)<=90&&Number.isFinite(f.lon)&&Math.abs(f.lon)<=180
const radians=a=>a*Math.PI/180
export function distanceMeters(z,f){
 const h=Math.sin(radians(f.lat-z.lat)/2)**2+Math.cos(radians(f.lat))*Math.cos(radians(z.lat))*Math.sin(radians(f.lon-z.lon)/2)**2
 return 12742000*Math.asin(Math.min(1,Math.sqrt(h)))
}
function contains(z,f){return distanceMeters(z,f)+f.accuracy<=z.radius}

// A large approved park can span a kilometre. Pin its room to a single
// coarse 50 m sector for the duration of play. Never keep a per-member
// sector, a history of fixes or include the sector in a client snapshot.
// Overlap at boundaries avoids splitting adjacent stations by grid lines.
const sectorWidth=50,reach=75
function sectors(zone,f){
 const lat=radians(f.lat),origin=radians(zone.lat),dl=radians(f.lon-zone.lon)
 const x=6371000*Math.cos(lat)*Math.sin(dl)
 const z=6371000*(Math.cos(origin)*Math.sin(lat)-Math.sin(origin)*Math.cos(lat)*Math.cos(dl))
 const i=Math.round(x/sectorWidth),j=Math.round(z/sectorWidth)
 const key=(a,b)=>(a+12)*25+b+12
 const matches=[]
 for(let a=i-2;a<=i+2;a++)for(let b=j-2;b<=j+2;b++){
   if(Math.hypot(x-a*sectorWidth,z-b*sectorWidth)+f.accuracy<=reach)matches.push(key(a,b))
 }
 return {sector:key(i,j),matches}
}
export function sameArea(room,proof){
 return !!proof&&room.zone===proof.zone&&(room.sector===undefined?
   proof.sector===undefined:!!proof.matches?.includes(room.sector))
}

export function goodFix(f,now){
 return !!f&&valid(f)&&Number.isFinite(f.accuracy)&&f.accuracy>0&&f.accuracy<=25&&
    Number.isFinite(f.at)&&now-f.at<15000&&f.at<=now+2000&&!f.mocked&&
    (f.speed==null||Number.isFinite(f.speed)&&f.speed>=0&&f.speed<=2.2)
}

// Device-side continuity check. The location adapter owns the previous
// measurement and releases it on stop. The service repeats the boundary,
// mock, speed and freshness checks on every proof.
export function plausible(previous,current){
 if(!previous)return true
 const dt=current.at-previous.at
 return dt>=0&&distanceMeters(previous,current)<=previous.accuracy+current.accuracy+2.2*dt/1000+2
}
export function eligible(list,proof,now,group=false){
 const f=proof?.fix
 if(!list?.length||!goodFix(f,now))return null
 const id=list.findIndex(z=>(group||z.tags?.includes(proof.marker))&&contains(z,f))
 if(id<0)return null
 const result={zone:id,until:Math.min(now,f.at)+15000}
 if(list[id].radius>reach)Object.assign(result,sectors(list[id],f))
 if(!group)result.seenTag=list[id].tags.indexOf(proof.marker)
 return result
}
