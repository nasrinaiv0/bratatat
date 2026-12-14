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
        # Swept, split-spoke forged wheel with recessed rotor and lug seats.
        for k in range(7):
            a=k*2*pi/7
            for d in (-1,1):
                def spoke(depth,r,phase):
                    return (s*depth,r*sin(a+phase),r*cos(a+phase))
                m.face([spoke(.419,.135,-.24),spoke(.417,.135,.24),
                        spoke(.382,.607,.058+d*.155),spoke(.395,.607,-.037+d*.155)],ALLOY,'Metal')
                m.face([spoke(.385,.15,-.23),spoke(.419,.135,-.24),
                        spoke(.395,.607,-.037+d*.155),spoke(.372,.607,-.04+d*.155)],'484a52','Metal')
            m.tube((s*.396,.118*sin(a),.118*cos(a)),(s*.43,.118*sin(a),.118*cos(a)),.031,BLACK,'Metal',5)
    # Dark sidewall lip, recessed channels and a brushed rim locking ring.
    for s in (-1,1):
        for rr,width,colour,kind in [(.618,.028,'a6aaa5','Metal'),(.719,.013,'17191d','Rubber'),(.832,.012,'151718','Rubber')]:
            for j in range(26):
                def edge(k,d):return (s*.378,d*sin(k*pi/13),d*cos(k*pi/13))
                m.face([edge(j,rr),edge(j+1,rr),edge(j+1,rr+width),edge(j,rr+width)],colour,kind)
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
    sill=H*(.599 if idx==0 else .554)
    # Longitudinal loft with the sill trimmed to the rolling tyre envelope.
    axle=.329*L
    clearance=r+.044
    stations=[-L*.5,-L*.48,-L*.435,-.19*L,0,.15*L,.452*L,.472*L,.492*L,-.452*L,-.472*L,-.492*L,.421*L,.483*L,.5*L]
    for s in (-1,1):
        stations.extend(s*axle+clearance*cos(i*pi/10) for i in range(11))
    stations.extend(L*(i/100) for i in range(31,50,2))
    prev=None
    for y in sorted(set(stations)):
        contour=max(0,(abs(y)/L-.404)/.096)**2
        shoulder=max(0,(y/L-.302)/.198)
        w=half*(1-.19*contour+.011*sin(pi*shoulder))
        swell=.024*max(0,1-((abs(y)-axle)/.68)**2)
        h=sill-.063*contour-.076*shoulder**1.55
        floor=.231
        diff=abs(abs(y)-axle)
        if diff<clearance+.0001:floor=r+sqrt(max(0,clearance*clearance-diff*diff))
        floor+=.059*contour
        profile=[(.83,floor),(.976,floor),(.983,floor+.042),(1,max(floor+.045,h*.648)),
                 (.998,max(floor+.054,h-.121)),(.983,h-.068+swell),
                 (.938,h-.016+swell),(.843,h+.006+swell),(.706,h+.014+swell*.47),
                 (.531,h+.018),(.31,h+.021)]
        if abs(y)>L*.4 and (y>0 or not pickup):
            profile=[(x,z-.038*contour**.68 if z>h-.115 else z) for x,z in profile]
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
    back=start+(.087 if pickup else .071*L if idx==1 else .133*L)
    end=L*.304
    front=L*.072
    def window(x,y,z):
        return (x*half*(.923-.187*z+.026*sin(pi*z)),y,sill+z*(H-sill-.052))
    for s in (-1,1):
        # Separate side panes and a real B-pillar.
        for k in range(2):
            u0=k*.5+.019;u1=(k+1)*.5-.019
            def side(u,t):
                a=start*(1-t)+back*t
                b=end*(1-t)+front*t
                return window(s,a+(b-a)*u,t)
            for j in range(4):
                lo,hi=j/4,(j+1)/4
                m.face([side(u0,lo),side(u1,lo),side(u1,hi),side(u0,hi)],GLASS,'AutoGlass')
                for u in (u0,u1):
                    m.tube(side(u,lo),side(u,hi),.034,BLACK,'Rubber',6)
                if not k:m.face([side(.478,lo),side(.522,lo),side(.522,hi),side(.478,hi)],BLACK,'Rubber')
            y=start+(end-start)*u0
            y=max(y,-.246*L)
            m.box(s*half,y,(sill+.25)*.5,.01,.012,sill-.327,BLACK,'Rubber')
            m.box(s*half,y+.122,sill-.149,.038,.168,.038,ALLOY,'Metal')
        # Kick plates, deep door returns and a pressed shoulder seam.
        m.tube((s*half,-.21*L,sill-.196),(s*half,.219*L,sill-.196),.009,'555960','Metal',5)
        m.box(s*half,.007,.297,.044,.446*L,.073,'272e33','Rubber')
        m.box(s*(half+.023),.007,.322,.007,.412*L,.014,ALLOY,'Metal')
        m.box(s*half,.217*L,(sill+.25)*.5,.01,.011,sill-.31,BLACK,'Rubber')
        m.tube(window(s,start,0),window(s,end,0),.021,ALLOY,'Metal',6)
        for y0,y1 in [(start,back),(end,front)]:
            for k in range(4):
                def pillar(i):return window(s,y0+(y1-y0)*i/4,i/4)
                m.tube(pillar(k),pillar(k+1),.049,paint,'Paint',7)
        m.tube(window(s,back,1),window(s,front,1),.055,paint,'Paint',8)
        m.tube(window(s,end-.199,.07),(s*(half+.075),end-.154,sill+.16),.032,BLACK,'Rubber')
        def mirror(j,d,r):
            a=j*pi/6
            return (s*(half+.072+.124*cos(a)*r),end-.204+d-.031*cos(a),sill+.174+.064*sin(a)*r)
        for j in range(12):
            for d,e,v,b in [(0,.077,1,1.031),(.077,.131,1.031,.653),(.131,.151,.653,.031)]:
                m.face([mirror(j,d,v),mirror(j+1,d,v),mirror(j+1,e,b),mirror(j,e,b)],paint,'Paint')
        m.face([mirror(j,0,.93) for j in range(12)],ALLOY,'Metal')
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
            for k in (back+.115,front-.093):
                m.box(s*half*.611,k,H+.007,.082,.231,.122,'272b31','Rubber')
            m.tube((s*half*.611,back+.047,H+.067),(s*half*.611,front-.032,H+.067),.031,'777e83','Metal')
            m.box(0,back-.124,H-.069,1.48,.278,.074,paint,'Paint',pitch=.094)
        m.box(.349*s,.002,sill-.027,.434,.36,.487,'343431','Rubber',pitch=-.159)
        m.box(.349*s,-.045,sill+.278,.255,.149,.197,'242629','Rubber')
    for y0,y1 in [(start,back),(end,front)]:
        direction=1 if y0>0 else -1
        def glass_point(i,j):
            u=i/5
            v=j/4
            X,Y,Z=window(u,y0+(y1-y0)*v,v)
            return (X,Y+direction*(1-u*u)*(.056*(1-v)+.04*sin(v*pi)),Z+.059*(1-u*u)*v)
        for i in range(-5,5):
            for j in range(4):
                m.face([glass_point(i,j),glass_point(i+1,j),glass_point(i+1,j+1),glass_point(i,j+1)],GLASS,'AutoGlass')
            m.tube(glass_point(i,0),glass_point(i+1,0),.019,BLACK,'Rubber',5)
    for k in (-1,1):
        # Stamped bonnet shut lines run down the crown into the LED strip.
        for j in range(11):
            def shut(n):
                y=L*(.313+.178*n/11)
                curve=max(0,(y/L-.404)/.096)**2
                return (k*half*(.694-.139*(n/11)**2),y,
                        sill+.0235-.063*curve-.076*((y/L-.302)/.198)**1.55-.038*curve**.68)
            m.tube(shut(j),shut(j+1),.0062,'151e25','Rubber',5)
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

def fascia(m,W,end,paint,sill):
    # Continuous wraparound optic belt with dark smoked backing,
    # distinct marker, segmented LED and return running around the corner.
    for side in (-1,1):
        def contour(u,h,out=0):
            return (u*W*.5,side*(end+.076+out-.67*max(0,abs(u)-.65)**1.58),
                    h+.093*abs(u)**3)
        for i in range(-16,16):
            u,v=i*.06,(i+1)*.06
            def band(lo,hi,c,mat,out=0):
                m.face([contour(u,lo,out),contour(v,lo,out),contour(v,hi,out),contour(u,hi,out)],c,mat)
            band(.209,.262,'10151a','Rubber')
            band(.262,.343,paint,'Paint')
            band(.343,.482,'171c22','Rubber')
            band(.482,.548,paint,'Paint')
            band(.548,.716,'131923' if side>0 else '3a101d','Lens')
            band(.716,.764,paint,'Paint')
            band(.665,.682,'cffcff' if side>0 else 'f43648','Light',.007)
            band(.282,.295,'585c60','Metal',.006)
            if abs(i+.5)>8:
                band(.582,.644,'4a5e69' if side>0 else '951d29','Lens',.006)
            if abs(i+.5)<9:
                for line in range(3):
                    z=.36+.049*line
                    band(z,z+.009,'586067','Metal',.009)
        for t in (-1,1):
            for i in range(5):
                u=.514+.069*i
                m.face([contour(t*x,z,.014) for x,z in
                        [(u,.586),(u+.035,.586),(u+.055,.639),(u+.021,.639)]],
                       'a4e4ff' if side>0 else 'ec2430','Light')
            for u in (.86,.89):
                m.tube(contour(t*u,.654,.013),contour(t*(u+.026),.625,.014),.011,'ff8b22','Lens',6)
            for i in range(4):
                u=t*(.619+i*.049)
                m.tube(contour(u,.363,.012),contour(u+t*.045,.464,.014),.014,'485659','Metal',5)
            m.tube(contour(t*.529,.337,.011),contour(t*.78,.335,.011),.009,ALLOY,'Metal',7)
        m.box(0,side*(end+.099),.635,.102,.023,.102,'1a2536','Rubber',roll=.785)
        m.box(0,side*(end+.114),.635,.065,.012,.065,'c5deed','Metal',roll=.785)
        # Return panel to the bonnet/rear deck. No open gap under the hatch.
        for k in range(-10,10):
            def edge(j,h):return contour(j*.078,h)
            H=sill-(.176 if side>0 else .081)
            m.face([edge(k,.762),edge(k+1,.762),((k+1)*.078*W*.5,side*(end-.06),H),
                    (k*.078*W*.5,side*(end-.06),H)],paint,'Paint')

def plates(m,end):
    # Numbered fictional fleet insert, seven-segment debossed lettering.
    table=['abcdef','bc','abged','abcgd','fgbc','afgcd','afgcde','abc','abcdefg','abcdfg']
    segs=[(0,1,1,0),(1,.5,0,1),(1,-.5,0,1),(0,-1,1,0),(-1,-.5,0,1),(-1,.5,0,1),(0,0,1,0)]
    for s in (-1,1):
        m.box(0,s*(end+.095),.421,.491,.031,.147,BLACK,'Rubber')
        m.box(0,s*(end+.112),.421,.462,.009,.127,PLATE,'Enamel')
        m.box(-s*.204,s*(end+.119),.421,.043,.004,.13,'214a7c','Enamel')
        for j,n in enumerate([0,9,3,8,1,6]):
            for i,(x,y,w,h) in enumerate(segs):
                if 'abcdefg'[i] in table[n]:
                    m.box(s*((j-2.5)*.055+.021+x*.016),s*(end+.119),.421+y*.036,
                          .008+w*.028,.005,.008+h*.031,BLACK,'Enamel')

def body(idx,name,L,W,H,paint,axles):
    m=Mesh(name,'vehicles')
    if idx==4:
        motorbike(m,paint,axles[2])
        return
    if idx in (0,1,5):passenger(m,idx,L,W,H,paint,axles[2])
    else:utility(m,idx,L,W,H,paint)
    end=L/2
    small=idx in (0,1,5)
    if small:fascia(m,W,end,paint,H*(.599 if idx==0 else .554))
    plates(m,end)
    for s in (-1,1):
        if not small:m.box(0,s*end,.365,W*.892,.081,.188,'2b3038','Rubber')
        if small:continue
        for t in (-1,1):
            m.box(t*.34*W,s*(end-.003),.66,.235*W,.111,.154,'c2d4dc' if s>0 else 'ab241d','Lens')
            m.box(t*.34*W,s*(end+.055),.633,.223*W,.015,.018,'f9edcd' if s>0 else 'e04327','Lens')
    if not small:
        for i in range(5):m.box(0,end+.029,.55+i*.047,W*.419,.053,.029,'25282d','Rubber')
        m.box(0,end+.075,.736,W*.91,.027,.021,'e2f6ff','Light')
        for side in (-1,1):
            m.box(side*.432*W,-end-.046,H*.688,.068,.032,H*.36,'e82637','Light')
    if name=='Taxi':
        m.box(0,0,H+.1,.479,.18,.192,'eadfc3','Lens')
        for j in range(-2,3):m.box(j*.074,.094,H+.1,.031,.019,.097,'132739','Enamel')
    m.produce()
