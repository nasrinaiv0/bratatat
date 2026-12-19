// Test-only adapter. This file is never a game entry point.
import * as T from 'three'
import {floorTracking} from '../../src/ar/tracking.js'
import {depthMask} from '../../src/ar/depth.js'
import {device} from '../../native.js'

function expect(ok,msg){if(!ok)throw new Error(msg)}
export async function lifecycle(){
 let time=1000,emit,live=false,removed=false,zoom=1,marked=[],enabled
 const errors=[]
 const bridge={
  async start(args){live=true;enabled=args.depth},
  async addListener(type,fn){
   expect(type==='arenaPose','wrong event')
   emit=fn
   return {remove(){removed=true}}
  },
  async setMark({index}){marked.push(index)},
  async setZoom(data){zoom=data.zoom},
  async stop(){live=false}
 }
 const clock=performance.now.bind(performance)
 performance.now=()=>time
 const tracker=floorTracking(true,m=>errors.push(m),bridge)
 const root=document.documentElement
 try{
  await tracker.open()
  expect(live&&enabled&&root.classList.contains('native-ar'),'opening')
  const a={x:0,y:-1.5,z:4},b={...a,z:5}
  const sample={x:0,y:0,z:0,tracking:true,yaw:0,pitch:-.35,roll:0,fov:61,lux:1400}
  const send=(props={},dt=33)=>{time+=dt;emit({...sample,a,b,...props})}
  send()
  expect(tracker.anchor().error,'no guessed native plane')
  send({surface:a})
  expect(tracker.anchor().next,'pin A')
  send({surface:{...b,z:6.5}})
  expect(tracker.anchor().error,'reject invalid spacing')
  send({surface:b})
  expect(tracker.anchor().done&&marked.join(',')==='1,2','pin B')
  send({surface:b,x:.012})
  let current=tracker.pose()
  expect(current.surface&&current.x>0&&current.x<.013&&current.offset.x===0,'sub-grid motion')
  expect(current.fov===61&&current.z===-4&&tracker.pad.z===-4,'local transform')
  expect(tracker.light.brightness>1,'light estimate')
  tracker.zoom(2.1)
  expect(zoom===2.1,'native zoom')
  send({x:.73})
  expect(!tracker.pose()&&tracker.status.includes('station'),'station limit')
  send({tracking:false})
  expect(!tracker.pose()&&!tracker.floor,'lost tracking')
  send({b:{...b,z:6.3}})
  expect(!tracker.pose()&&tracker.status.includes('alignment lost'),'changed anchors')
  const near=Array(24*14).fill(12)
  send({depth:near})
  expect(tracker.pose()?.depth?.length===336,'grid accepted')
  send({depth:near},100)
  expect(!tracker.pose()&&tracker.status.includes('space'),'pause close obstacle')
  send({},340)
  expect(tracker.pose()&&!tracker.pose().depth,'stale samples discarded')
  send({depth:near},100)
  send({depth:near},100)
  send({depth:Array(336).fill(60)},100)
  expect(tracker.pose(),'resume clear')
  time+=680
  expect(!tracker.pose(),'suspend stale tracker')
  tracker.stop();tracker.stop()
  expect(removed&&!live&&!root.classList.contains('native-ar'),'cleanup')
  send({error:true})
  expect(!tracker.pose()&&!errors.length,'ignore late sensor events')
  device.batterySaver=true
  const saver=floorTracking(true,m=>errors.push(m),bridge)
  await saver.open()
  expect(!enabled,'skip depth in battery saver')
  saver.stop()
  return 'tracking, alignment, zoom, boundaries, obstacles, stale data and power mode'
 }finally{performance.now=clock;device.batterySaver=false;tracker.stop()}
}

export function occlusion(){
 const gl=new T.WebGLRenderer({alpha:true,antialias:false,preserveDrawingBuffer:true})
 gl.setSize(192,112)
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(60,192/112,.05,160)
 const cube=new T.Mesh(new T.BoxGeometry(10,8,.2),new T.MeshBasicMaterial({color:0xff0000}))
 cube.position.z=-3
 scene.add(cube)
 const mask=depthMask(scene)
 const context=gl.getContext(),rgba=new Uint8Array(4)
 const alpha=(x,y)=>{
  context.readPixels(x,111-y,1,1,context.RGBA,context.UNSIGNED_BYTE,rgba)
  return rgba[3]
 }
 const check=(samples,zoom=1)=>{
   mask(samples,cam,zoom)
   gl.render(scene,cam)
   expect(context.getError()===context.NO_ERROR,'GL error')
 }
 try{
  const grid=new Uint8Array(24*14)
  check(grid)
  expect(alpha(96,56)===255,'unknown distance')
  check(grid.slice().fill(100))
  expect(alpha(96,56)===255,'virtual object before measured plane')
  check(grid.slice().fill(20))
  expect(alpha(96,56)===0,'near depth must occlude')
  const tile=grid.slice()
  tile[3*24+7]=20
  check(tile)
  expect(alpha(60,28)===0&&alpha(60,84)===255,'correct display coordinates')
  check(tile,1.5)
  expect(alpha(60,28)===255&&alpha(42,14)===0,'aligned after zoom')
  check(undefined)
  expect(alpha(60,28)===255&&alpha(42,14)===255,'clear after expiry')
  return context.getParameter(context.VERSION)+' depth readback, crop, orientation, zoom, expiry'
 }finally{mask.dispose();cube.material.dispose();cube.geometry.dispose();gl.dispose()}
}

import {watchVenue} from '../../src/ar/location.js'
export async function locations(){
 let accept,session,started=0,stops=[],removed=0
 const fixes=[],failures=[]
 const driver={
  async addListener(type,listener){
    expect(type==='venueFix','raw location subscription')
    accept=listener
    return {remove(){removed++}}
  },
  async start(options){session=options.session;started++},
  async stop(options){stops.push(options.session)}
 }
 const subscribe=()=>watchVenue(f=>fixes.push(f),reason=>failures.push(reason),driver)
 const early=subscribe()
 early()
 await Promise.resolve()
 expect(!started&&removed===1,'cancellation before permission')
 const stop=subscribe()
 await Promise.resolve()
 const now=Date.now(),emit=(fields={})=>accept({lat:0,lon:0,at:now,accuracy:7,session,...fields})
 emit({session:session-1})
 emit({at:now-18000})
 emit({accuracy:32})
 expect(!fixes.length&&!failures.length,'old or imprecise first fix')
 emit({deviceName:'do not send',hardwareId:789})
 expect(fixes.length===1&&!('session' in fixes[0])&&!('hardwareId' in fixes[0]),'location fields')
 emit({lon:.00003,at:now+10})
 emit({lat:.002,at:now+30})
 expect(failures.length===1&&fixes.length===2,'implausible change')
 emit()
 stop()
 expect(fixes.length===2&&removed===2&&stops.length===2,'teardown')
 for(const message of [{speed:6},{error:'mocked'},{error:'denied'}]){
   const end=subscribe()
   await Promise.resolve()
   emit(message)
   end()
 }
 expect(fixes.length===2&&removed===5&&failures.length===4,'native safety checks')
 expect(new Set(stops).size===5,'session-scoped permission cancellation')
 return 'foreground permission, accuracy, movement, mock flags, session isolation, cancellation'
}
