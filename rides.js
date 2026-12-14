import * as T from 'three'
import {batch,sides,half} from './shapes.js'
const black='#191931',rubber='#0a0c1a',steel='#797799',glass='#16243f',silver='#c6cee1',light='!#bffcff',tail='!#ff3459'

export function motorModel(type){
 const car=type===0,bike=type===1,jeep=type===2,quad=type===3
 const color=['#752ff4','#0fbfac','#e82e51','#f4891b'][type]
 const root=new T.Group()
 const body=batch(({box,pipe,fin,ball})=>{
   if(car){
     box(0,.49,0,1.92,.47,3.82,color,.18)
     box(0,.23,0,1.97,.115,3.88,black,.04)
     box(0,.71,-.18,1.85,.26,2.41,black,.09)
     box(0,.881,-.8,1.86,.46,1.03,color,.12)
     box(0,.804,.88,1.65,.39,.15,glass,.047,0,-.44)
     box(0,.658,.87,1.81,.21,.24,silver,.039)
     box(0,.616,1.338,1.04,.22,1,'#3b238a',.053)
     box(0,.843,-1.583,2.01,.089,.344,black,.043)
     box(0,.614,-1.912,1.6,.124,.036,tail,.02)
     box(0,.44,1.9,.91,.2,.076,black,.026)
     for(let i=-3;i<4;i++)box(i*.104,.435,1.96,.021,.081,.026,light,.012,.4)
   }
   if(jeep){
     box(0,.69,0,2.04,.77,4.45,color,.15)
     box(0,.42,.04,2.08,.24,4.59,steel,.08)
     box(0,1.07,-.57,1.97,.55,3.23,'#fad043',.06)
     box(0,1.61,-.69,1.78,.57,2.9,glass,.065)
     box(0,1.946,-.67,2.09,.18,3.2,silver,.095)
     box(0,1.041,1.43,1.74,.21,1.56,silver,.061)
     box(0,.816,2.241,1.29,.61,.11,black,.046)
     for(let j=-5;j<=5;j++)box(j*.1,.82,2.303,.032,.48,.025,silver,0)
     for(const s of sides){
       for(let j=0;j<6;j++)box(.91*s,1.584,.67-j*.535,.084,.6,.057,silver,.018)
       box(.986*s,.8,-.61,.091,.203,2.76,silver,.033)
       box(.992*s,1.08,-.61,.112,.163,2.72,'#28aec9',.014)
       pipe(.763*s,1,2.22,.134,.134,.15,light,0,half)
       pipe(.525*s,2.047,.81,.089,.089,.26,'!#ffac58',0,half)
     }
     box(0,1.25,-2.227,.73,1.41,.087,black,.044)
     box(0,1.934,-2.227,1.8,.118,.057,tail,.017)
     for(let j=0;j<4;j++)pipe(.99,.97,.66-j*.57,.077,.077,1.39,steel)
   }
   if(bike||quad){
     box(0,.54,0,bike?.4:1.28,.48,1.55,black,.102)
     box(0,.68,-.12,.52,.31,1.19,color,.086)
     box(0,.872,-.215,.426,.163,.744,rubber,.074)
     ball(0,.881,.33,.58,.42,.78,color)
     box(0,.94,.77,.492,.3,.424,black,.05,0,-.38)
     box(0,1.163,.49,1.064,.087,.073,steel,.024)
     box(0,.932,-.83,.466,.136,.285,color,.043)
     box(0,.912,-.983,.33,.081,.039,tail,.018)
     for(const s of sides){
       pipe(s*.105,.774,.831,.042,.045,.86,steel,0,-.3)
       pipe(s*.244,.535,.021,.17,.17,.13,steel,half)
       box(.128*s,.955,1.005,.18,.087,.067,light,.022,.26*s)
       box(.43*s,1.164,.493,.23,.113,.123,rubber,.043)
       box(.247*s,.674,-.4,.064,.204,1.22,color,.037,0,.219)
       if(quad)for(const a of sides)box(s*.609,.83,a*.771,.5,.14,.868,color,.036)
     }
   }
   if(car||jeep)for(const s of sides){
     box(.731*s,.582,car?1.903:2.219,.334,.118,.046,light,.026,.21*s)
     box(.784*s,.586,car?-1.88:-2.213,.32,.134,.066,tail,.026)
     box(s*(jeep?1.036:.95),.38,0,.072,.098,2.53,light,.021)
     if(car)box(.419*s,.87,-1.59,.108,.352,.119,black,.019)
     pipe(.467*s,.28,car?-1.88:-2.19,.089,.089,.17,black,0,half)
   }
 })
 root.add(body)
 const wheels=[]
 for(const s of (bike?[0]:sides))for(const a of sides){
   const r=bike?.353:jeep?.452:quad?.393:.361
   const wheel=batch(({pipe})=>{
     const w=bike?.256:quad?.384:.286
     pipe(0,0,0,r,r,w,rubber,half,0,20)
     pipe(0,0,0,r*.71,r*.71,w+.026,steel,half)
     pipe(0,0,0,r*.58,r*.58,w+.032,black,half)
     pipe(0,0,0,r*.248,r*.248,w+.054,color,half)
   })
   wheel.position.set(s*(car?.91:quad?.676:1),r,a*(car?1.22:jeep?1.43:bike?.949:.771))
   wheels.push(wheel);root.add(wheel)
 }
 root.userData.animate=(speed,t)=>{for(const wheel of wheels)wheel.rotation.x=t*.001*speed/.36}
 return root
}

export function aircraftModel(type){
 const base=type?'#f2782f':'#8a41fa',color=type?'!#ffd52b':'!#63ffeb'
 return batch(({box,pipe,fin,ball})=>{
   box(0,.21,0,1.58,.95,4.5,silver,.34)
   box(0,.407,-.48,1.36,.69,3.76,base,.28)
   ball(0,.7,.59,1.45,.776,2.53,glass)
   box(0,1.023,.688,.71,.062,1.05,'#52cade',.035)
   box(0,.41,-2.18,.64,.12,.258,tail,.034)
   for(const s of sides){
     const wing=type?[[.29,.123],[2.22,1.09],[3.331,.86],[1.61,-.84],[.39,-1.87]]:[[.46,.98],[2.29,.046],[4.41,-1.77],[3.3,-1.87],[.421,-.5]]
     fin(0,.21,0,wing.map(([x,y])=>[x*s,y]),.162,base,0,half,0,.057)
     const dx=type?2.426:2.06
     pipe(s*dx,.227,-.57,.453,.575,2.469,black,0,half,16)
     pipe(s*dx,.227,-.625,.493,.58,1.687,silver,0,half,16)
     pipe(s*dx,.227,-1.84,.451,.45,.184,color,0,half,16)
     pipe(s*dx,.227,-1.975,.274,.347,.282,'!#fff6dc',0,half,12)
     pipe(s*dx,.227,-2.471,.337,.022,.864,color,0,half,10)
     fin(s*.63,.69,-1.68,[[-.27,0],[-.45,1.21],[.22,.98],[.86,0]],.112,base,-s*.21,0,half)
     box(.794*s,.558,-1.16,.101,.097,1.7,color,.02)
   }
 })
}

