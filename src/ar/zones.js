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
function contains(z,f){
 const h=Math.sin(radians(f.lat-z.lat)/2)**2+Math.cos(radians(f.lat))*Math.cos(radians(z.lat))*Math.sin(radians(f.lon-z.lon)/2)**2
 const distance=12742000*Math.asin(Math.min(1,Math.sqrt(h)))
 return distance+f.accuracy<=z.radius
}
export function eligible(list,proof,now,group=false){
 const f=proof?.fix
 if(!list?.length||!f||!valid(f)||!Number.isFinite(f.accuracy)||f.accuracy<=0||f.accuracy>25||
    !Number.isFinite(f.at)||now-f.at>15000||f.at>now+2000||f.mocked||
    f.speed!=null&&(!Number.isFinite(f.speed)||f.speed<0||f.speed>2.2))return null
 const id=list.findIndex(z=>(group||z.tags?.includes(proof.marker))&&contains(z,f))
 if(id<0)return null
 const result={zone:id,until:Math.min(now,f.at)+15000}
 if(!group)result.seenTag=list[id].tags.indexOf(proof.marker)
 return result
}
