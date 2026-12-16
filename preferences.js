import {fpsOptions,presets,recommended,lastPerformance,clearPerformance} from './graphics.js'
import {names,controlNames,layout,overlaps,profile,saveProfile,place,safeInsets} from './profiles.js'
import {point} from './view3d.js'
import {device} from './native.js'

export const toggle=(name,title,enabled,small='')=>`<button class="option pref-switch" data-pref="${name}" aria-pressed="${!!enabled}"><div><strong>${title}</strong>${small?`<small>${small}</small>`:''}</div><i class="switch"></i></button>`

export function graphicsPanel(dialog,state,save,pop){
 const auto=presets[recommended(device,navigator)]
 const options=['Auto',...presets.map(t=>t.name)]
 const chosen=options.includes(state.graphics)?state.graphics:'Auto'
 const target=fpsOptions.includes(state.fps)?state.fps:60
 const stats=state.showFps&&lastPerformance
 const choices=(id,current,rows)=>rows.map(v=>`<button data-tune="${id}" data-value="${v}" aria-pressed="${v===current}">${v}</button>`).join('')
 pop('graphics','Graphics',`<div class="pref-pane">
 <section><h3>Scene quality</h3><div class="settings-grid visual-quality">${choices('graphics',chosen,options)}</div>
 <p>Auto recommends ${auto.name} for this device.</p>
 ${stats?`<div class="frame-report"><h3>Last match</h3>
 <strong>${stats.fps} FPS</strong> average over ${stats.seconds} s
 <p>95th percentile frame time · ${stats.p95>1000?'over 1 s':stats.p95+' ms'}.</p>
 <small>Final quality · ${stats.preset} · ${stats.width} × ${stats.height}</small></div>`:''}</section>
 <section><h3>Frame rate limit</h3><div class="settings-grid">${choices('fps',target,fpsOptions)}</div>
 <p>Actual FPS depends on your screen, performance and temperature.</p>
 ${toggle('adaptive','Adaptive graphics',state.adaptive!==false,'Reduce scene detail during heavy effects.')}
 <h3>Resolution</h3><div class="settings-grid">${[.65,.8,1].map(n=>`<button data-tune="resolution" data-value="${n}" aria-pressed="${(state.resolution||1)===n}">${n*100}%</button>`).join('')}</div>
 <h3>Camera damage effects</h3>
 <div class="settings-grid">${choices('damageFx',state.damageFx||'Standard',['Off','Reduced','Standard'])}</div>
 <p>Adjust the red edge effect. Health and shield readouts stay visible.</p>
 ${toggle('fieldLook','Field lighting',state.fieldLook!==false,'Matte finishes. Adds cinematic color to districts on High and above.')}
 ${toggle('texture','Surface textures',state.texture!==false)}
 ${toggle('shadows','Dynamic shadows',state.shadows!==false)}
 ${toggle('reflections','Scene reflections',state.reflections!==false)}
 ${toggle('particles','Combat particles',state.particles!==false)}
 ${toggle('aa','Anti-aliasing on High and above',state.aa!==false)}
 ${toggle('showFps','FPS counter',state.showFps,'After play, see frame times here until you close the game.')}
 </section></div>
 <button class="primary wide" data-a="settings">Done</button>`)
 for(const btn of dialog.querySelectorAll('[data-tune],[data-pref]')){
   btn.onclick=()=>{
     const k=btn.dataset.tune
     if(k){
      state[k]=['fps','resolution'].includes(k)?Number(btn.dataset.value):btn.dataset.value
      for(const el of btn.parentElement.children)el.setAttribute('aria-pressed',el===btn)
     }else{
      const newValue=btn.getAttribute('aria-pressed')!=='true'
      state[btn.dataset.pref]=newValue
      if(btn.dataset.pref==='showFps'&&!newValue){
        clearPerformance()
        dialog.querySelector('.frame-report')?.remove()
      }
      btn.setAttribute('aria-pressed',newValue)
     }
     save()
   }
 }
}

const slider=(id,label,v,min,max)=>`<label class="range-row"><span>${label}</span><b>${v}%</b><input data-range="${id}" type="range" min="${min}" max="${max}" value="${v}"></label>`
export function controlsPanel(dialog,state,save,pop,guns,tab=0){
 const pref=profile(state)
 const update=()=>{saveProfile(state,pref);save()}
 const show=()=>controlsPanel(dialog,state,save,pop,guns,tab)
 const model=state.gun%7
 const tabs=['Layout','Aiming','Actions']
 const sections=[
  `<div><h3>Saved profiles</h3><div class="settings-grid layouts">${names.map((n,i)=>`<button data-profile="${i}" aria-pressed="${pref.index===i}">${n}</button>`).join('')}</div>
  ${toggle('left','Left-handed',pref.left)}
  ${toggle('floating','Floating move stick',pref.floating)}
  </div><div>
  ${slider('size','Button size',pref.size,70,145)}
  ${slider('opacity','Opacity',pref.opacity,28,100)}
  <button class="secondary wide" data-edit>Arrange HUD</button>
  <p>Drag each control and adjust its size. Changes are saved to the active profile.</p></div>`,
  `<div>
   ${slider('x','Horizontal',pref.x,20,220)}
   ${slider('y','Vertical',pref.y,20,220)}
   ${slider('ads','Scoped aim',pref.ads,20,150)}
  </div><div>
    <label class="aim-model">Model sensitivity<select aria-label="Model for sensitivity">${guns.map((name,id)=>`<option value="${id}" ${id===model?'selected':''}>${name}</option>`).join('')}</select></label>
    ${slider('model','Aim speed',pref.model[model],25,180)}
    ${slider('gyro','Phone motion · Camera only',pref.gyro,25,180)}
  </div>`,
  `<div>
    ${toggle('swipe','Swipe to look',pref.swipe,'Drag open space or the fire button to turn.')}
    ${toggle('assist','Aim slowdown',pref.assist,'Casual modes only.')}
    ${toggle('auto','Auto fire',pref.auto,'Offline drones and Titan Hunt.')}
  </div><div>
    ${pref.index===0?toggle('extraFire','Second fire button',pref.extraFire):'<p>Extra fire button enabled for this profile.</p>'}
    ${toggle('tactical','Tactical HUD',pref.tactical,'Compass, contrast rings and gold controls.')}
    ${toggle('edgeFire','Fire at aim stick edge',state.edgeFire,'Solo modes only.')}
    <p>Ranked duels require manual fire. Phone motion is reserved for camera modes.</p>
  </div>`
 ]
 pop('controls','Controls',`<div class="switch-tabs">${tabs.map((label,i)=>`<button class="${i===tab?'selected':''}" data-page="${i}">${label}</button>`).join('')}</div>
 <div class="pref-pane">${sections[tab]}</div>
 <div class="pref-foot"><button class="secondary" data-defaults>Reset profile</button><button class="primary" data-a="settings">Done</button></div>`)
 const panel=dialog.querySelector('.pref-pane')
 for(const btn of dialog.querySelectorAll('[data-profile]'))btn.onclick=()=>{state.profile=+btn.dataset.profile;save();show()}
 for(const btn of dialog.querySelectorAll('[data-page]'))btn.onclick=()=>{tab=+btn.dataset.page;show()}
 for(const btn of dialog.querySelectorAll('[data-pref]'))btn.onclick=()=>{
   const id=btn.dataset.pref,value=btn.getAttribute('aria-pressed')!=='true'
   if(id==='edgeFire')state.edgeFire=value
   else pref[id]=value
   btn.setAttribute('aria-pressed',value)
   update()
 }
 const modelList=panel.querySelector('select')
 if(modelList)modelList.onchange=()=>{
   const el=panel.querySelector('[data-range=model]')
   el.value=pref.model[+modelList.value]
   el.previousElementSibling.textContent=el.value+'%'
 }
 for(const input of dialog.querySelectorAll('[data-range]'))input.oninput=()=>{
   const id=input.dataset.range
   if(id==='model')pref.model[+modelList.value]=+input.value
   else pref[id]=+input.value
   input.previousElementSibling.textContent=input.value+'%'
   update()
 }
 const edit=panel.querySelector('[data-edit]')
 if(edit)edit.onclick=()=>editor(dialog,pref,update,show,pop)
 dialog.querySelector('[data-defaults]').onclick=()=>{
   delete state.profiles?.[pref.index]
   save();show()
 }
}

export function editor(dialog,pref,save,close,pop){
 let focus='shoot',drag=null,W,H,positions,insets,variant='arena'
 const keys=Object.keys(controlNames)
 pop('editor','Arrange HUD',`<div class="hud-canvas">${keys.map(id=>`<button class="move-tool" data-control="${id}">${controlNames[id]}</button>`).join('')}
 <div class="hud-palette">
 <div><strong></strong><button data-tool="map">Camera</button><button data-tool="shift">Move panel</button></div>
 ${slider('size','Size',100,65,165)}${slider('alpha','Opacity',100,25,100)}
 <small>Drag a control to move it</small>
 <div><button data-tool="reset">Reset HUD</button><button data-tool="done">Done</button></div>
 </div></div>`,false)
 const root=dialog.querySelector('.hud-canvas')
 const panel=root.querySelector('.hud-palette')
 const items=Array.from(root.querySelectorAll('[data-control]'))
 const [scale,opacity]=panel.querySelectorAll('input')
 const tool=name=>panel.querySelector('[data-tool='+name+']')
 pref.positions={...pref.positions}
 pref.alphas={...pref.alphas}
 pref.sizes={...pref.sizes}
 function paint(){
   positions=layout(pref,W,H,insets)
   const visible=[]
   for(const el of items){
     const id=el.dataset.control
     el.hidden=(id==='shoot2'&&!pref.extraFire)||(variant==='arena'?id==='center':['view','flight','ride'].includes(id))
     if(el.hidden)continue
     visible.push(id);place(el,positions[id])
     el.setAttribute('aria-pressed',focus===id)
   }
   const hits=overlaps(positions,visible)
   panel.querySelector('small').textContent=hits.length?hits[0].map(k=>controlNames[k]).join(' and ')+' overlap':'Drag a control to move it'
   panel.querySelector('small').classList.toggle('warning',!!hits.length)
 }
 const resize=()=>{
   W=root.clientWidth;H=root.clientHeight
   insets=safeInsets(root);paint()
 }
 function choose(key){
   focus=key
   panel.querySelector('strong').textContent=controlNames[key]
   scale.value=Math.round((pref.sizes[key]||1)*100)
   opacity.value=Math.round(positions[key].opacity*100)
   for(const i of [scale,opacity])i.previousElementSibling.textContent=i.value+'%'
   paint()
 }
 for(const input of [scale,opacity])input.oninput=()=>{
  if(input===scale)pref.sizes[focus]=+input.value/100
  else pref.alphas[focus]=+input.value/100
  input.previousElementSibling.textContent=input.value+'%'
  save();paint()
 }
 for(const el of items){
  const id=el.dataset.control
  el.onpointerdown=ev=>{
    if(drag)return
    ev.preventDefault();el.setPointerCapture(ev.pointerId)
    choose(id)
    const pos=point(ev,root.getBoundingClientRect())
    drag={pointer:ev.pointerId,x:pos.x-positions[id].x,y:pos.y-positions[id].y}
  }
  el.onpointermove=ev=>{
    if(!drag||drag.pointer!==ev.pointerId)return
    const pos=point(ev,root.getBoundingClientRect())
    const x=(pos.x-drag.x)/W,y=(pos.y-drag.y)/H
    pref.positions[id]={x:pref.left?1-x:x,y}
    paint()
  }
  el.onlostpointercapture=ev=>{if(drag?.pointer===ev.pointerId){drag=null;save()}}
  el.onkeydown=ev=>{
    if(!ev.key.startsWith('Arrow'))return
    ev.preventDefault()
    const {x,y}=positions[id],factor=ev.shiftKey?10:2
    const nx=(x+(ev.key==='ArrowRight'?factor:ev.key==='ArrowLeft'?-factor:0))/W
    pref.positions[id]={x:pref.left?1-nx:nx,y:(y+(ev.key==='ArrowDown'?factor:ev.key==='ArrowUp'?-factor:0))/H}
    choose(id);save()
  }
 }
 tool('reset').onclick=()=>{pref.positions={};pref.sizes={};pref.alphas={};pref.size=100;pref.opacity=100;paint();choose('shoot');save()}
 tool('shift').onclick=()=>panel.classList.toggle('aside')
 tool('map').onclick=()=>{variant=variant==='arena'?'camera':'arena';tool('map').textContent=variant==='arena'?'Camera':'Arena';choose('shoot')}
 tool('done').onclick=()=>{save();close()}
 const observer=new ResizeObserver(()=>{if(root.isConnected)resize();else observer.disconnect()})
 observer.observe(root)
 resize();choose(focus)
}
