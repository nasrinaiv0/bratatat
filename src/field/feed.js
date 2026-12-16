// Adapted from mshumer/Claude-of-Duty src/ui/killfeed.js (MIT, public/credits.txt).
// Fixed-size row pool. Match time stops on pause. Use textContent for names.
export function matchFeed(root){
 const rows=Array.from({length:3},()=>{
   const line=document.createElement('div')
   line.hidden=true
   const source=document.createElement('span'),target=document.createElement('span')
   line.append(source,' › ',target)
   root.append(line)
   return {line,source,target,until:0}
 })
 return {
   report(g,p,event){
     const name=id=>id===p.id?'You':g.players[id]?.name||'Pilot'
     const row=rows.pop()
     row.source.textContent=name(event.from)
     row.target.textContent=event.kind==='pilot'?name(event.to):
       event.kind==='wing'?name(event.to-50)+' · Drone':event.kind
     row.line.classList.toggle('local',event.from===p.id||event.to===p.id||event.to===p.id+50)
     row.line.hidden=false
     row.until=g.t+5600
     root.prepend(row.line)
     rows.unshift(row)
   },
   update(time){
     for(const row of rows)if(row.until&&time>=row.until){
       row.line.hidden=true
       row.until=0
     }
   }
 }
}
