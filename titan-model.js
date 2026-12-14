import {lightTitan} from './src/rendering/titan-light.js'
import * as T from 'three'
import {batch,half,sides} from './shapes.js'
const dark='#1b213b',metal='#4e5775',orange='#ec5b19',shell='#d1deea',iron='#2f3650',light='!#ff6524',hot='!#ffda62'
export function titanModel(simple=false){
 const root=new T.Group(),chest=new T.Group(),head=new T.Group(),arms=[],legs=[]
 root.add(chest,head)
 const torso=batch(({ball,box,pipe,fin})=>{
   pipe(0,-.18,0,1.55,.84,2.12,dark,0,0,8)
   box(0,.25,0,3.39,1.53,1.61,metal,.24)
   box(0,1.14,-.22,2.26,.62,1.38,dark,.13)
   box(0,-1.13,0,2.14,.56,1.22,metal,.083)
   for(let j=0;j<4;j++)box(0,-1.08+j*.145,.68,.91,.089,.34,j===1?light:iron,.027)
   for(const s of sides){
    const face=[[.24,.61],[1.18,1.24],[1.9,1.13],[1.6,.19],[.67,-.27]]
    fin(0,0,.72,face.map(([x,y])=>[x*s,y]),.38,shell,0,0,0,.049)
    box(1.32*s,.674,.996,1.3,.43,.17,orange,.073,s*.36)
    box(1.32*s,.605,1.079,1.15,.11,.16,hot,.034,s*.36)
    box(.99*s,-.56,.718,.46,.846,.347,iron,.14,-s*.478)
    pipe(1.35*s,.74,-.838,.418,.417,2.42,metal,-s*.12)
    pipe(1.47*s,1.882,-.838,.474,.49,.339,dark,-s*.12)
    pipe(1.5*s,2.07,-.838,.4,.4,.14,light)
    if(!simple)for(let i=0;i<4;i++){
     box(1.26*s,-.788+.19*i,.82,.41,.127,.131,i===1?hot:metal,.02,.116*s)
     box(1.628*s,1.359-i*.11,-.81,.189,.081,.474,orange,.018)
    }
   }
   pipe(0,.143,.94,.849,.794,.359,iron,0,half,12)
   pipe(0,.143,1.182,.677,.726,.18,orange,0,half,12)
   pipe(0,.143,1.303,.58,.61,.105,dark,0,half,12)
   for(let i=0;i<10;i++){
    const a=i*Math.PI/5
    box(Math.cos(a)*.715,.143+Math.sin(a)*.715,1.303,.179,.103,.077,metal,.019,a)
   }
 })
 chest.add(torso)
 const core=batch(({pipe,ball})=>{
  pipe(0,0,0,.492,.479,.15,light,0,half,12)
  ball(0,0,.048,.67,.67,.3,hot,0,12)
  ball(0,0,.13,.34,.34,.23,'!#ffffd1',0,9)
 })
 core.position.set(0,.143,1.34);chest.add(core)
 const helm=batch(({box,pipe})=>{
  box(0,0,0,1.58,1.041,1.293,dark,.189)
  box(0,.423,-.039,1.7,.53,1.377,shell,.153)
  box(0,.38,.562,1.19,.333,.159,orange,.064)
  box(0,.078,.653,1.276,.127,.049,light,.032)
  box(0,-.257,.574,.704,.454,.316,metal,.064)
  for(let j=-1;j<=1;j++)box(.196*j,-.268,.742,.099,.329,.042,dark,.015)
  for(const s of sides){
    pipe(.8*s,.044,.008,.46,.461,.363,iron,half)
    pipe(.999*s,.044,.008,.299,.272,.046,orange,half)
    box(.488*s,.044,.74,.494,.081,.073,hot,.034,s*.173)
  }
 })
 head.position.set(0,1.641,.28);head.add(helm)
 for(const s of sides){
  const leg=batch(({box,pipe})=>{
    pipe(0,-.431,0,.435,.389,1.153,dark)
    box(0,-.693,0,.911,1.237,.982,orange,.115)
    pipe(0,-1.32,0,.463,.434,1.091,metal,half)
    box(0,-1.666,.081,1.029,1.164,1.19,iron,.153)
    box(0,-1.331,.576,.796,.86,.462,shell,.094)
    box(0,-1.436,.817,.642,.154,.067,light,.019)
    box(0,-2.083,.296,1.232,.557,1.625,dark,.12)
    box(0,-2.016,.775,1.221,.332,.754,metal,.061)
    if(!simple)for(let i=0;i<3;i++)box(s*.466,-.389-i*.217,0,.147,.127,.796,metal,.025)
  })
  leg.position.set(s*.92,-.93,0);leg.rotation.z=s*.064;root.add(leg);legs.push(leg)
  const arm=batch(({box,pipe,ball})=>{
   ball(0,0,0,1.35,1.45,1.63,dark,0,9)
   box(.183*s,.341,0,1.477,.971,1.947,orange,.171)
   box(.237*s,.618,-.09,1.466,.631,1.439,shell,.16)
   box(.251*s,.214,.983,.838,.282,.144,dark,.045)
   box(.255*s,.191,1.077,.602,.109,.078,light,.023)
   pipe(0,-.825,0,.426,.378,1.437,metal)
   box(0,-1.658,.213,1.066,1.41,1.197,iron,.156,0,-.201)
   box(.098*s,-1.737,.729,.84,.985,.537,shell,.127,0,-.19)
   box(.127*s,-1.631,1.04,.573,.196,.081,orange,.031)
   box(0,-2.543,.481,1.04,.812,1.119,dark,.149)
   for(let j=-1;j<=1;j++)box(.284*j,-2.64,.93,.246,.657,.39,metal,.057)
   if(!simple)for(let j=0;j<4;j++)box(s*.522,-1.115-j*.222,.15,.109,.151,.978,j===2?hot:orange,.023,-s*.09)
  })
  arm.position.set(2*s,.415,0);arm.rotation.z=s*.157;root.add(arm);arms.push(arm)
 }
 const swing=lightTitan(root,core,simple)
 root.userData.animate=(boss,t,motion)=>{
  const a=boss.action,ramp=Math.min(1,(t-boss.actionStart)/Math.max(1,boss.next-boss.actionStart))
  const stride=motion&&a==='stalk'?Math.sin(t*Math.PI/(785-boss.phase*58)):0
  swing.value=.376*stride
  const rise=a==='slam'?Math.sin(Math.min(ramp*1.17,1.57)):a==='charge'?.62:0
  const bend=a==='exposed'?.22:a==='intro'?(1-ramp)*.67:0
  chest.rotation.x=bend
  head.rotation.x=bend
  head.position.y=1.641-bend*1.19
  chest.position.y=motion?.046*Math.sin(t/344):0
  for(let i=0;i<2;i++){
   legs[i].rotation.x=stride*(i?.18:-.18)
   arms[i].rotation.x=-rise*2.61-stride*(i?.22:-.22)+bend
   arms[i].rotation.z=(.159+rise*.18)*(i?1:-1)
  }
  core.scale.setScalar((a==='exposed'?1.33:1)*(motion?1+.073*Math.sin(t/(rise?49:157)):1))
 }
 return root
}

