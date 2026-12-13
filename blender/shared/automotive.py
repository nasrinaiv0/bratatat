"""Vehicle modules. X across the road, Y forward, wheels centred at z=r."""
from geometry import Mesh,Vector,pi,sin,cos,shade,sqrt
import math

BLACK='181e21'
ALLOY='b7bdba'
GLASS='345068'
PLATE='e1e3d7'

def wheel_kit():
    m=Mesh('Wheel','vehicles')
    # Radiused shoulders, sidewalls, outer lip, rotor and directional grooves.
    n=26
    prev=None
    for x,r in [(-.374,.51),(-.374,.84),(-.329,.963),(-.27,1),(.27,1),(.329,.963),(.374,.84),(.374,.51)]:
        ring=[(x,r*sin(2*pi*i/n),r*cos(2*pi*i/n)) for i in range(n)]
        if prev:
            for i in range(n):m.face([prev[i-1],prev[i],ring[i],ring[i-1]],'222429','Rubber')
        prev=ring
    for i in range(28):
        a=2*pi*i/28
        for s in (-1,1):
            def groove(x,u):return (s*x,sin(a+u)*1.003,cos(a+u)*1.003)
            m.face([groove(.008,0),groove(.26,.076),groove(.26,.125),groove(.008,.049)],'0e1012','Rubber')
    for w,r,c in [(.736,.641,'75797c'),(.744,.597,'252b31'),(.751,.444,'697078'),(.789,.183,ALLOY)]:
        m.tube((-w/2,0,0),(w/2,0,0),r,c,'Metal',n)
    for s in (-1,1):
        m.box(s*.379,-.363,.062,.014,.115,.303,'a75330','Enamel')
        for k in range(7):
            a=k*2*pi/7
            m.box(.391*s,.339*sin(a),.339*cos(a),.049,.116,.52,ALLOY,'Metal',pitch=-a)
            m.tube((s*.396,.118*sin(a),.118*cos(a)),(s*.43,.118*sin(a),.118*cos(a)),.031,BLACK,'Metal',5)
    m.produce()

def motorbike(m,paint,r):
    for s in (-1,1):
        x=.155*s
        # Fork tubes, rear springs, passenger pegs and folded mirror stalks.
        m.tube((x,.71,r),(x,.438,1.119),.034,ALLOY,'Metal',9)
        m.tube((x,.71,r),(x,.602,.644),.05,'46525a','Metal')
        m.tube((x,-.71,r),(x,-.036,.391),.046,BLACK,'Metal')
        m.tube((x,-.674,r),(x,-.453,.786),.033,'ced1cf','Metal')
        m.tube((x,.418,1.119),(.36*s,.37,1.13),.031,BLACK,'Rubber')
        m.tube((.241*s,.411,1.12),(.348*s,.48,1.34),.009,'a6a9a7')
        m.box(.358*s,.48,1.362,.134,.051,.084,BLACK,'Rubber',rot=-s*.34)
        m.box(.358*s,.454,1.362,.122,.015,.064,ALLOY,'Metal',rot=-s*.34)
        m.box(s*.189,-.075,.382,.149,.62,.051,'30353c','Rubber')
        m.tube((x,-.202,.411),(x,-.91,.592),.078,'404048','Metal')
        m.tube((x,-.91,.592),(x,-.924,.596),.057,BLACK,'Rubber')
    for i in range(12):
        a=i*pi/12
        m.box(0,.71+.376*cos(a),r+.376*sin(a),.29,.112,.039,paint,'Paint',pitch=a+pi/2)
    m.box(0,.042,.55,.34,.86,.341,BLACK,'Rubber')
    m.box(0,-.19,.751,.418,1.17,.188,paint,'Paint',pitch=-.146)
    m.box(0,-.231,.902,.39,.99,.107,BLACK,'Rubber',pitch=-.134)
    m.box(0,.469,.891,.37,.29,.46,paint,'Paint',pitch=.216)
    m.box(0,.635,1.048,.312,.044,.134,'d6e5ea','Lens',pitch=.23)
    m.box(0,.53,1.245,.329,.033,.273,GLASS,'AutoGlass',pitch=.441)
    m.box(0,-.713,.873,.331,.058,.093,'c22724','Lens')
    m.box(0,-.788,.728,.216,.023,.126,PLATE,'Enamel',pitch=.23)
    m.box(0,-.873,1.134,.53,.489,.38,'ea9237','Enamel')
    m.box(0,-.873,1.326,.542,.5,.041,BLACK,'Rubber')
    m.produce()

def passenger(m,idx,L,W,H,paint,r):
    half=W/2
    pickup=idx==5
    sill=H*(.61 if not pickup else .565)
    # Longitudinal loft with the sill trimmed to the rolling tyre envelope.
    axle=.329*L
    clearance=r+.044
    stations=[-L*.5,-L*.48,-L*.435,-.19*L,0,.15*L,.452*L,.472*L,.492*L,-.452*L,-.472*L,-.492*L,.421*L,.483*L,.5*L]
    for s in (-1,1):
        stations.extend(s*axle+clearance*cos(i*pi/10) for i in range(11))
    prev=None
    for y in sorted(set(stations)):
        contour=max(0,(abs(y)/L-.404)/.096)**2
        w=half*(1-.15*contour)
        h=sill-.114*contour
        floor=.231
        diff=abs(abs(y)-axle)
        if diff<clearance+.0001:floor=r+sqrt(max(0,clearance*clearance-diff*diff))
        floor+=.059*contour
        profile=[(.83,floor),(.976,floor),(1,floor+.047),
                 (.997,max(floor+.049,h-.127)),(.969,h-.044),(.918,h-.009),(.639,h+.009)]
        if abs(y)>L*.4 and (y>0 or not pickup):
            profile=[(x,z-.111*contour**.68 if z>h-.115 else z) for x,z in profile]
        ring=[(s*w*x,y,z) for s,items in [(-1,profile),(1,profile[::-1])] for x,z in items]
        if prev:
            for j in range(len(ring)):
                body=j not in (0,1,len(ring)-1)
                m.face([prev[j-1],prev[j],ring[j],ring[j-1]],paint if body else BLACK,'Paint' if body else 'Rubber')
        else:m.face(ring[::-1],paint,'Paint')
        prev=ring
    m.face(prev,paint,'Paint')
    m.box(0,0,.321,W*.714,L*.899,.214,BLACK,'Rubber')
    start=-L*(.148 if pickup else .446 if idx==1 else .342)
    back=start+(.063 if pickup or idx==1 else .133*L)
    end=L*.278
    front=L*.088
    def window(x,y,z):
        return (x*half*(.917-.181*z),y,sill+z*(H-sill-.052))
    for s in (-1,1):
        # Separate side panes and a real B-pillar.
        for k in range(2):
            u0=k*.5+.019;u1=(k+1)*.5-.019
            def side(u,t):
                a=start*(1-t)+back*t
                b=end*(1-t)+front*t
                return window(s,a+(b-a)*u,t)
            m.face([side(u0,0),side(u1,0),side(u1,.995),side(u0,.995)],GLASS,'AutoGlass')
            for u in (u0,u1):
                m.tube(side(u,0),side(u,1),.033,BLACK,'Rubber',6)
            y=start+(end-start)*u0
            y=max(y,-.246*L)
            m.box(s*half,y,(sill+.25)*.5,.01,.012,sill-.327,BLACK,'Rubber')
            m.box(s*half,y+.122,sill-.149,.038,.168,.038,ALLOY,'Metal')
        m.tube(window(s,start,0),window(s,end,0),.021,ALLOY,'Metal',6)
        for y0,y1 in [(start,back),(end,front)]:
            m.tube(window(s,y0,0),window(s,y1,1),.052,paint,'Paint',8)
        m.tube(window(s,back,1),window(s,front,1),.055,paint,'Paint',8)
        m.tube(window(s,end-.199,.07),(s*(half+.075),end-.154,sill+.16),.032,BLACK,'Rubber')
        m.box(s*(half+.069),end-.134,sill+.168,.234,.138,.108,paint,'Paint',rot=-s*.32)
        m.box(s*(half+.069),end-.201,sill+.173,.191,.012,.078,'9eaebe','Metal',rot=-s*.32)
        for a in (-1,1):
            prev=None
            for i in range(13):
                k=i*pi/12
                p=(s*half,a*axle+cos(k)*clearance,r+sin(k)*clearance)
                if prev:m.tube(prev,p,.023,'272b2d','Rubber',5)
                prev=p
        m.box(s*(half-.013),0,.261,.047,2*axle-2*clearance,.076,BLACK,'Rubber')
        if pickup:
            m.box(s*half*.84,-L*.33,sill+.054,.061,L*.305,.131,BLACK,'Rubber')
        elif idx==1:
            m.tube((s*half*.611,back,H+.067),(s*half*.611,front,H+.067),.031,'777e83','Metal')
        m.box(.349*s,.002,sill-.027,.434,.36,.487,'343431','Rubber',pitch=-.159)
        m.box(.349*s,-.045,sill+.278,.255,.149,.197,'242629','Rubber')
    for y0,y1 in [(start,back),(end,front)]:
        m.face([window(-1,y0,0),window(1,y0,0),window(1,y1,1),window(-1,y1,1)],GLASS,'AutoGlass')
    # Crown the roof transversely and longitudinally.
    def roof(i,j):
        u=i/5
        f=j/6
        return (u*half*.736,back+f*(front-back),H-.053+.053*(1-u*u)+.031*sin(f*pi))
    for i in range(-5,5):
        for j in range(6):
            m.face([roof(i,j),roof(i+1,j),roof(i+1,j+1),roof(i,j+1)],paint,'Paint')
    if pickup:m.box(0,-L*.329,sill+.025,W*.797,L*.298,.033,BLACK,'Rubber')
    for s in (-1,1):
        m.tube((s*.43,end+.024,sill+.012),(s*.43-.426,end-.078,sill+.134),.011,BLACK,'Rubber',5)
    m.box(0,front,sill-.048,W*.73,.34,.096,'332d29','Rubber')

def utility(m,idx,L,W,H,paint):
    # Integrated body corners, inset glass, roof rails and ventilation.
    half=W/2; van=idx in (2,6)
    lo=H*(.427 if van else .483)
    section=[(-1,.217),(-1,H-.144),(-.974,H-.044),(-.931,H),(.921,H),(.976,H-.042),(1,H-.135),(1,.217)]
    def point(x,z,y):return (x*half*(1-.09*max(0,(abs(y)/L-.452)/.048)),y,z)
    for a,b in zip([-.5,-.468,.46],[ -.468,.46,.5]):
        for k in range(8):
            m.face([point(*section[k-1],a*L),point(*section[k],a*L),point(*section[k],b*L),point(*section[k-1],b*L)],paint,'Paint')
    for s in (-1,1):
        m.face([point(x,z,s*.5*L) for x,z in section],paint,'Paint')
        x=s*(half+.014)
        m.box(x,0,.387,.047,L*.91,.114,BLACK,'Rubber')
        m.box(x,.013,lo-.217,.033,L*.932,.078,'e23938' if idx==6 else 'edbe55','Enamel')
        panes=1 if van else 7
        for i in range(panes):
            span=L*(.18 if van else .854/panes)
            y=L*.453-span*(i+.5)
            m.box(x,y,(lo+.895*H)*.5,.028,span-.057,.895*H-lo,GLASS,'AutoGlass')
            m.box(x+s*.019,y,lo,.036,span-.055,.062,BLACK,'Rubber')
            m.box(x+s*.02,y,.784*H,.036,span-.055,.026,'5c666c','Metal')
        for i in (0,1):
            m.box(x,L*(.261-.596*i),H*.515,.018,.022,H*.821,BLACK,'Rubber')
        m.box(x,.289*L,lo-.107,.059,.186,.047,ALLOY,'Metal')
        m.tube((x,.394*L,.794*H),(x+s*.234,.436*L,.824*H),.031,BLACK,'Rubber')
        m.box(x+s*.216,.424*L,.73*H,.118,.127,.368,BLACK,'Rubber')
        m.box(x+s*.216,.424*L-.068,.73*H,.096,.016,.32,'a7b4b8','Metal')
        m.box(s*W*.231,-L*.5-.016,H*.679,W*.411,.041,H*.331,GLASS,'AutoGlass')
        m.box(s*W*.211,L*.5+.018,H*.665,W*.413,.06,H*.429,GLASS,'AutoGlass')
        m.tube((s*.61,L*.5+.063,lo+.023),(s*.61-.43,L*.5+.064,lo+.352),.013,BLACK,'Rubber')
        for k in range(6):m.box(x,-.34*L,.67+.044*k,.031,.591,.026,BLACK,'Rubber')
        for a in (-1,1):
            radius=.437 if idx in (3,7) else .33
            def p(k,r):
                angle=k*pi/14
                return (x,a*.329*L+r*cos(angle),radius+r*sin(angle))
            m.box(x,a*L*.329,radius*.76,.023,2*radius+.167,radius*.51,BLACK,'Rubber')
            for k in range(14):
                m.face([(x,a*L*.329,radius),p(k,radius+.072),p(k+1,radius+.072)],BLACK,'Rubber')
                m.tube(p(k,radius+.071),p(k+1,radius+.071),.034,'495156','Metal',5)
    if idx==6:
        for s in (-1,1):m.box(s*.34,.201*L,H+.059,.648,.31,.143,'b22223' if s<0 else '3272de','Lens')
    if not van:
        m.box(0,0,H+.076,W*.69,L*.479,.161,'7e8590','Metal')
        for k in range(11):m.box(0,.093*k,H+.166,1.13,.055,.025,BLACK,'Rubber')

def fascia(m,W,end,paint):
    # Rolled bumper piers, inset radiator opening and curved wing lamps.
    for side in (-1,1):
        def bumper(u,h):
            y=end+.071-.203*abs(u)**5
            return (u*W*.5,y*side,h+.071*u*u)
        def panel(points,c,finish):
            m.face([bumper(x,z) for x,z in points],c,finish)
        for j in range(-10,10):
            u=j*.098;v=u+.098
            for low,high,c,surface in [(.208,.27,'242c30','Rubber'),(.27,.393,paint,'Paint'),(.396,.495,'242a30' if abs(u)<.51 else paint,'Rubber' if abs(u)<.51 else 'Paint')]:
                panel([(u,low),(v,low),(v,high),(u,high)],c,surface)
        for t in (-1,1):
            # Tapered optical recess around two projectors and marker strip.
            def optic(u,h,offset=.0):
                return (t*u*W*.5,side*(end+.061+offset-.49*max(0.,u-.65)**1.34),.65+h+.16*(u-.68))
            for scale,c,surface,o in [(1.09,'141a1f','Rubber',0),(1.,'547184' if side>0 else '87231e','Lens',.009)]:
                def q(u,h):return optic(.692+(u-.692)*scale,h*scale,o)
                m.face([q(.419,-.054),q(.495,-.109),q(.82,-.081),q(.951,.081),q(.923,.126),q(.482,.089)],c,surface)
            for j,u in enumerate((.554,.712)):
                a=optic(u,0,.014)
                b=optic(u,0,.038)
                m.tube(a,b,.076 if j==0 else .061,'252d37' if side>0 else 'a12f26','Rubber',14)
                m.tube(b,optic(u,0,.049),.054 if j==0 else .046,'d3e2e6' if side>0 else 'de3825','Lens',14)
                m.tube(optic(u,0,.049),optic(u,0,.055),.026,'8ea7ab' if side>0 else 'bd3027','Lens',11)
            for j in range(6):
                u=.464+.071*j
                m.tube(optic(u,.065,.043),optic(u+.072,.065,.043),.009,'f7f7d5' if side>0 else 'de4239','Lens',6)
            m.tube(optic(.823,.038,.034),optic(.882,.086,.033),.024,'e19946','Lens',8)
            m.box(t*.352*W,side*(end+.033),.376,.119*W,.043,.071,BLACK,'Rubber',rot=-side*t*.17)
            if side>0:
                m.tube((t*.353*W,end+.053,.377),(t*.353*W,end+.072,.377),.027,'ece8da','Lens',12)
    m.box(0,end+.027,.631,W*.434,.086,.272,'12181a','Rubber')
    for j in range(-8,9):
        m.box(j*W*.024,end+.076,.646,.013,.016,.204,'394046','Metal')
    for s in (-1,1):
        m.box(0,end+.078,.641+s*.116,W*.436,.027,.019,ALLOY,'Metal')
    m.box(0,end+.103,.667,.087,.02,.087,ALLOY,'Metal',roll=.785)

def body(idx,name,L,W,H,paint,axles):
    m=Mesh(name,'vehicles')
    if idx==4:
        motorbike(m,paint,axles[2])
        return
    if idx in (0,1,5):passenger(m,idx,L,W,H,paint,axles[2])
    else:utility(m,idx,L,W,H,paint)
    end=L/2
    small=idx in (0,1,5)
    if small:fascia(m,W,end,paint)
    for s in (-1,1):
        if not small:m.box(0,s*end,.365,W*.892,.081,.188,'2b3038','Rubber')
        m.box(0,s*(end+.093),.421,.514,.039,.157,PLATE,'Enamel')
        for j in range(6):m.box((j-2.5)*.067,s*(end+.117),.421,.035,.007,.072 if j!=2 else .046,BLACK,'Metal')
        if small:continue
        for t in (-1,1):
            m.box(t*.34*W,s*(end-.003),.66,.235*W,.111,.154,'c2d4dc' if s>0 else 'ab241d','Lens')
            m.box(t*.34*W,s*(end+.055),.633,.223*W,.015,.018,'f9edcd' if s>0 else 'e04327','Lens')
    for i in range(5):m.box(0,end+.029,.55+i*.047,W*.419,.053,.029,'25282d','Rubber')
    if name=='Taxi':
        m.box(0,0,H+.1,.479,.18,.192,'eadfc3','Lens')
        for j in range(-2,3):m.box(j*.074,.094,H+.1,.031,.019,.097,'132739','Enamel')
    m.produce()
