// Shared lobby and simulation contract. The original time-driven ring room
// remains available for older clients which do not send a playlist.
export const playlists=Object.freeze({
 free:{name:'Free-for-all',min:2,max:6,seconds:90,summary:'Each pilot has a shield core. Most points wins.'},
 duel:{name:'1v1 Duel',min:2,max:2,seconds:60,summary:'Two cores, one minute. Outscore the other pilot.'},
 pairs:{name:'2v2 Team Battle',min:4,max:4,seconds:120,teams:true,summary:'Two against two. Protect the cyan cores.'},
 teams:{name:'5v5 Team Battle',min:10,max:10,seconds:150,teams:true,summary:'Two five-pilot teams. Protect the cyan cores.'},
 titan:{name:'Titan Hunt',min:2,max:6,seconds:180,coop:true,summary:'Together, break the Colossus before time runs out.'},
 support:{name:'Drone Support',min:2,max:6,seconds:100,teams:true,summary:'Faster drone returns. Score for disabling rival drones.'},
 survival:{name:'Survival',min:1,max:6,seconds:150,coop:true,summary:'Clear five drone waves with shared extra lives.'},
 range:{name:'Training Range',min:1,max:6,seconds:90,coop:true,summary:'Practice together on harmless targets. No rank change.'},
 classic:{name:'Classic rings',min:2,max:6,seconds:90,summary:'Turn or swipe to tag the drifting virtual rings.'}
})
export const cameraMode=r=>playlists[r.playlist??'classic']
export const seatLimit=r=>cameraMode(r).max
export const enoughSeats=r=>{
 const {min,max,teams}=cameraMode(r),n=r.members.length
 return n>=min&&n<=max&&(!teams||n%2===0)
}
export const seatTeam=(mode,id)=>mode.coop?0:mode.teams?id%2:id
export const modeSize=mode=>mode.min===mode.max?String(mode.max):mode.min+'–'+mode.max
