import * as T from 'three'
import {batch,sides,half} from './shapes.js'
import {dyes,pilotStats} from './pilots.js'
import {pose} from './movement.js'

const dark='#1e2037',ink='#0c1023',metal='#50516c',white='#fffdf5'
export function avatar(style){
 const root=new T.Group(),upper=new T.Group()
 root.add(upper)
 const {suit,extra,dye,hero}=style
 const {base,shell,trim}=dyes[dye],accent='!'+trim
 const species=pilotStats(style).species
 const bulk=species==='bear'?1.15:species==='bunny'?.89:1
 const street=suit===1,heavy=suit===2,air=suit===3
 const torso=batch(({box,ball,pipe,fin})=>{
   // Flexible body mesh, ceramic chest plates and layered utility belt.
   ball(0,.025,0,.64,.58,.43,dark)
   pipe(0,.29,0,.315,.205,.45,street?base:dark,0,0,10)
   box(0,.12,0,.57,.115,.49,ink,.023)
   box(0,.13,.245,.185,.116,.038,metal,.02)
   box(0,.13,.266,.13,.042,.02,accent,.01)
   if(street){
    ball(0,.38,-.18,.74,.45,.52,shell)
    box(0,.32,0,.68,.41,.51,base,.14)
    box(0,.29,.269,.021,.35,.018,metal,.007)
    for(const s of sides){
      box(.094*s,.38,.27,.022,.17,.022,shell,.012,.09*s)
      box(.155*s,.212,.263,.17,.058,.027,dark,.012,-.39*s)
    }
   }else{
    box(0,.38,.02,heavy?.79:.67,.28,.49,heavy?shell:base,.09)
    for(const s of sides){
      const poly=[[.02,.35],[.18,.5],[.313,.46],[.252,.33],[.08,.275]].map(([a,b])=>[a*s,b])
      fin(0,0,.26,poly,.052,heavy?base:shell)
      box(.192*s,.389,.304,.156,.045,.023,accent,.011,.51*s)
      box(.22*s,.23,.145,.094,.22,.13,metal,.031,-.25*s)
    }
    if(air)for(const s of sides)box(.125*s,.357,.324,.045,.32,.042,ink,.02,.45*s)
   }
   box(0,.417,.319,.112,.112,.018,dark,.021,Math.PI/4)
   box(0,.417,.333,.055,.055,.012,accent,.008,Math.PI/4)
   pipe(0,.54,0,.215,.222,.09,ink)
   if(extra===2){
    pipe(0,.548,0,.315,.28,.115,base)
    for(const s of sides)box(.22*s,.32,-.34,.14,.58,.09,s===1?base:shell,.03,-.41*s,.29)
   }
   box(0,.304,-.231,.428,.402,.23,air?base:metal,.051)
   for(let i=0;i<3;i++)box(0,.26+i*.07,-.352,.29,.034,.06,i===1?accent:dark,.013)
   for(const s of sides){
    box(.281*s,.105,0,.15,.169,.31,street?metal:base,.035)
    if(extra===3||air){
      pipe(.265*s,.33,-.3,.128,.089,.38,shell,-s*.22)
      pipe(.319*s,.126,-.3,.087,.116,.097,ink)
      pipe(.32*s,.061,-.3,.086,.066,.055,accent)
      fin(0,0,-.32,[[.18,.5],[.54,.59],[.37,.23],[.21,.21]].map(([x,y])=>[x*s,y]),.1,base)
    }
   }
 })
 upper.add(torso)
 torso.scale.x=bulk
 const head=batch(({box,ball,pipe,fin})=>{
  ball(0,.015,-.008,.9,.803,.808,base,0,22)
  ball(0,.058,-.046,.965,.752,.73,shell,0,18)
  box(0,-.107,.089,.821,.47,.655,dark,.21)
  box(0,.003,.184,.86,.428,.57,ink,.186)
  box(0,-.249,.299,.37,.127,.175,shell,.044)
  box(0,-.258,.392,.18,.051,.02,dark,.016)
  box(0,.277,.232,.19,.18,.151,base,.061,0,.31)
  box(0,.274,.32,.076,.089,.019,accent,.022,Math.PI/4)
  if(extra===1)box(0,.323,0,.646,.21,.19,metal,.088)
  for(const s of sides){
   const cat=species==='cat',fox=species==='fox'
   const size=extra===1?.162:.125
   pipe(s*.442,.024,-.028,size,size,.112,dark,half,0,16)
   pipe(s*.496,.024,-.028,size*.88,size*.88,.035,extra===1?base:metal,half)
   pipe(s*.516,.024,-.028,.069,.069,.019,accent,half)
   if(cat||fox){
    const outer=[[.126,.301],[.439,.555+(fox?.14:0)],[.455,.227],[.36,.113]]
    const inner=[[.226,.326],[.408,.476+(fox?.114:0)],[.39,.25],[.351,.219]]
    fin(0,0,-.06,outer.map(([x,y])=>[s*x,y]),.213,fox?base:dark,0,0,0,.029)
    fin(0,0,.058,inner.map(([x,y])=>[s*x,y]),.022,accent)
    if(fox)box(.362*s,-.149,.315,.32,.086,.102,shell,.014,s*.41)
   }else if(species==='bear'){
    pipe(.37*s,.328,-.053,.168,.168,.21,dark,0,half,16)
    pipe(.37*s,.329,.058,.128,.128,.024,base,0,half,16)
    pipe(.37*s,.329,.074,.076,.076,.016,accent,0,half,16)
    box(.152*s,-.16,.422,.275,.139,.098,shell,.06,.135*s)
   }else{
    box(.243*s,.521,-.09,.21,.727,.18,base,.099,-s*.195)
    box(.243*s,.544,.012,.132,.491,.031,accent,.035,-s*.195)
    box(.26*s,.65,.035,.165,.066,.066,dark,.012,-s*.195)
   }
   // A bright eye graphic inset into the curved black faceplate.
   const eye=[[.055,-.008],[.304,.056],[.234,-.058],[.128,-.06]].map(([x,y])=>[s*x,y])
   fin(0,.032,.473,eye,.013,accent,0,0,0,.004)
   box(.181*s,.016,.487,.132,.018,.009,'!#fffef0',.005,.22*s)
   box(.251*s,.157,.435,.21,.029,.015,metal,.011,.156*s)
   box(.305*s,-.141,.395,.13,.033,.049,base,.01,-s*.194)
   box(.306*s,-.185,.387,.13,.023,.029,accent,.009,-s*.194)
  }
  box(0,-.12,.472,.061,.042,.022,metal,.013,Math.PI/4)
 })
 head.position.y=.893;upper.add(head)
 const legs=[],arms=[],calves=[]
 for(const s of sides){
  const leg=batch(({box,ball})=>{
    ball(0,0,0,.275,.244,.307,dark)
    box(0,-.147,0,.253,.334,.288,street?base:ink,.07)
    box(.112*s,-.147,0,.083,.227,.206,heavy?shell:metal,.039)
    box(.155*s,-.125,0,.02,.046,.143,accent,.009)
  })
  const boot=batch(({ball,box})=>{
    ball(0,-.004,0,.25,.256,.275,metal)
    box(0,-.134,.038,.267,.32,.332,street?ink:base,.068)
    box(0,-.024,.184,.234,.206,.083,heavy?base:shell,.051)
    box(0,-.115,.212,.21,.028,.03,accent,.009)
    box(0,-.298,.077,.299,.19,.426,dark,.039)
    box(0,-.264,.182,.284,.135,.263,shell,.041)
    box(0,-.36,.083,.302,.066,.43,base,.02)
    box(0,-.302,-.146,.175,.053,.042,accent,.012)
  })
  root.add(leg);leg.add(boot)
  leg.position.set(s*.174*bulk,0,0);boot.position.y=-.329
  legs.push(leg);calves.push(boot)
  const arm=batch(({ball,box,pipe})=>{
   ball(0,0,0,.235,.247,.279,dark)
   box(0,-.061,0,heavy?.32:.261,heavy?.256:.22,.353,street?base:shell,.087,s*.14)
   box(s*.105,-.052,.101,.07,.124,.18,base,.022)
   box(s*.134,-.044,.142,.026,.053,.096,accent,.009)
   pipe(0,-.222,0,.093,.116,.23,dark)
   box(0,-.332,.05,.219,.219,.284,base,.062,0,-.44)
   box(.101*s,-.326,.06,.035,.128,.193,ink,.018,0,-.44)
   box(.127*s,-.331,.063,.021,.056,.13,accent,.012,0,-.44)
   ball(0,-.461,.131,.196,.213,.222,ink)
   for(let i=0;i<3;i++)box(0,-.423-i*.044,.214,.15,.038,.047,metal,.013)
  })
  arm.position.set(s*.356*bulk,.422,0)
  arm.rotation.z=s*.25
  upper.add(arm);arms.push(arm)
 }
 root.position.y=.72;root.add(upper)
 function animate(player,t,motion,stance){
  const riding=stance==='riding',armed=stance==='armed',preview=stance==='preview'
  const anim=pose(player,t,motion)
  const idle=motion?Math.sin(t*.002+hero):0
  const lean=armed?.11:0
  upper.rotation.x=(riding?.18:anim.lean)+lean
  upper.position.y=anim.bob
  head.rotation.y=preview?idle*.067:0
  head.rotation.x=-.03-(player.pitch||0)*.65-lean
  legs[0].rotation.x=riding?-1.27:anim.leg
  legs[1].rotation.x=riding?-1.27:anim.other
  calves[0].rotation.x=riding?1.25:anim.knee
  calves[1].rotation.x=riding?1.25:anim.otherKnee
  for(let i=0;i<2;i++){
   const s=i?1:-1
   legs[i].rotation.z=s*(riding?.29:.112)
   arms[i].rotation.x=armed?-1.01:riding?-1.16:-.16+anim.shoulder*s+idle*.048
   arms[i].rotation.z=armed?-s*.33:s*(.227+idle*.032)
  }
 }
 root.userData.animate=animate
 return root
}

