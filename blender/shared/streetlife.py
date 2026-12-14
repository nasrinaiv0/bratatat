"""Street furniture and planting. Local axes follow each shop's entrance."""
from town import turn,pi,cos,sin,shade
from random import Random

def bed(t,kind,x,y,angle,scale,z):
    planting=t.data.setdefault('planting',{'Shrub':[],'Grass':[],'Vine':[]})
    planting[kind].append([round(f,3) for f in (x,y,angle,scale,z)])

def streetlife(t):
    rng=Random(1007 if t.city=='bgc' else 733)
    steel='394447'
    timber='95633c' if t.city=='davao' else 'b78759'
    light='a3acb0'
    stone='aba798' if t.city=='davao' else 'acb2ac'
    for unit in t.data['shops']:
        x,y=unit['at']
        a=unit['angle']
        m=t.mesh(unit['name']+' promenade','plaza',(x,y,0),a)
        def local(u,v):return turn(x,y,a,u,v)
        def wall(u,v,w,d,h):t.wall(*local(u,v),w,d,h)
        for side in (-1,1):
            u=side*7.18;v=-6.59
            # Raised aggregate trough with cap, inset soil, drainage slot and feet.
            for f in (-1,1):
                m.box(u+.638*f,v,.193,.151,.59,.12,steel)
                m.box(u+.957*f,v,.667,.089,.769,.088,stone)
                m.box(u,v+f*.344,.665,1.847,.084,.093,stone)
                m.box(u+.673*f,v-.352,.285,.124,.013,.032,'403836')
            m.box(u,v,.441,1.958,.681,.41,shade(stone,.91))
            m.box(u,v,.637,1.831,.642,.071,'44392b')
            wall(u,v,1.98,.749,.712)
            for k in range(3):
                xx,yy=local(u+(k-1)*.57,v+rng.uniform(-.09,.09))
                bed(t,'Shrub',xx,yy,rng.uniform(-pi,pi),rng.uniform(.84,1.28),.651)
                bed(t,'Grass',xx,yy,rng.uniform(-pi,pi),.71,.65)
            if unit['id']%2==0 or side==1:
                # A separate hanging basket below the edge of the canopy.
                bx=side*5.33
                by=-6.33
                m.box(bx,by,3.038,1.266,.318,.26,'845941' if t.city=='davao' else steel,'Metal')
                m.box(bx,by,3.153,1.292,.365,.069,timber)
                for j in (-1,1):
                    m.tube((bx+.46*j,by,3.115),(bx+.46*j,-6.026,3.45),.014,steel)
                bed(t,'Vine',*local(bx,by-.176),a,rng.uniform(.74,1.12),3.162)
            # Low bollards with inset reflectors. Door clearance exceeds 3 m.
            q=side*1.987
            m.tube((q,-7.283,.137),(q,-7.283,.227),.152,steel)
            for lo,hi,c in [(.192,.798,steel),(.798,.884,'eac36d'),(.884,.979,steel),(.979,.997,light)]:
                m.tube((q,-7.283,lo),(q,-7.283,hi),.089,c,'Metal',10)
            wall(q,-7.283,.197,.197,1)
        # Slatted hardwood seat anchored alongside the display case.
        u=-4.035;v=-6.615
        for s in (-1,1):
            px=u+.779*s
            m.box(px,v,.366,.089,.48,.427,steel,'Metal')
            m.box(px,v,.176,.176,.55,.058,light,'Metal')
            m.tube((px,v+.132,.438),(px,v+.356,1.185),.036,steel)
            m.tube((px,v-.221,.532),(px,v-.221,.801),.028,steel)
            m.tube((px,v-.221,.801),(px,v+.235,.801),.028,steel)
        for k in range(5):
            m.box(u,v-.225+k*.106,.589,1.94,.091,.055,shade(timber,rng.uniform(.85,1.07)))
        for k in range(4):
            m.box(u,v+.147+k*.035,.734+k*.121,1.94,.047,.102,shade(timber,rng.uniform(.8,1.06)),pitch=-.275)
        wall(u,v,1.938,.62,1.169)
        # Ribbed refuse bin with open slot, weather hood and stainless rim.
        u=3.241
        for lo,hi,r,c in [(.147,.214,.252,steel),(.21,.951,.281,'284242'),(.942,.986,.301,light),
                           (.986,1.008,.272,'141916'),(1.193,1.26,.316,steel)]:
            m.tube((u,v,lo),(u,v,hi),r,c,'Metal',16)
        for i in range(16):
            k=i*pi/8
            px=u+.281*cos(k);py=v+.281*sin(k)
            m.box(px,py,.59,.034,.037,.711,shade(timber,rng.uniform(.77,.999)),rot=k)
            if i%8==0:m.tube((px,py,.978),(px,py,1.216),.017,light)
        wall(u,v,.602,.602,1.26)
        if unit['type']=='cafe':
            u=4.929
            m.tube((u,v,.148),(u,v,.236),.25,steel)
            m.tube((u,v,.231),(u,v,.899),.047,steel)
            m.tube((u,v,.889),(u,v,.96),.445,timber,'Stone',18)
            for s in (-1,1):
                xx=u+s*.765
                for j in (-1,1):
                    m.tube((xx,v+j*.18,.155),(xx,v-j*.18,.574),.026,steel)
                    m.tube((xx+s*.16,v+j*.18,.526),(xx+s*.24,v+j*.18,.988),.023,steel)
                m.box(xx,v,.571,.422,.465,.061,shade(timber,1.23))
                m.box(xx+s*.214,v,.909,.047,.446,.16,timber)
            wall(u,v,2.041,.833,.98)
        m.produce()
    m=t.mesh('Soil wells and curbside railings','plaza')
    for x,y,kind,scale in t.data['trees']:
        raised=any(abs(tx-x)<.01 and abs(ty-y)<.01 and .69<h<.8 and w>1.5 for tx,ty,w,d,b,h in t.data['walls'])
        height=.816 if raised else .166
        if not raised:
            m.tube((x,y,.14),(x,y,.164),.598,'544534','Stone',13)
            for j in range(12):
                a=j*pi/6
                m.box(x+.612*sin(a),y+.612*cos(a),.174,.319,.059,.043,'565651','Metal',rot=-a)
        for k in range(3):
            a=k*2.399+rng.uniform(-.61,.61)
            bed(t,'Grass',x+.311*sin(a),y+.311*cos(a),a,rng.uniform(.45,.767),height)
        if raised:bed(t,'Shrub',x+.432,y+.32,x,.848,height)
    m.produce()
    rails(t)
    shelter(t)
    repairs(t)

def rails(t):
    w,h=t.half
    for side in (-1,1):
        # Along the public edge of the car park, leaving the crossing clear.
        x=side*(w+1.04)
        y=side*38.14
        m=t.mesh('Galvanized guard rail','plaza',(x,y,0))
        for i in (-1,0,1):
            m.box(0,i*1.945,.574,.105,.113,.859,'51595c','Metal')
            m.box(0,i*1.945,.197,.196,.218,.101,'706f66')
            m.box(0,i*1.945,1.01,.12,.128,.124,'efb759','Enamel')
        for z in (.379,.836,.989):m.tube((0,-1.933,z),(0,1.944,z),.033,'929798','Metal',7)
        for i in range(12):
            u=-1.78+i*.319
            m.box(0,u,.61,.021,.041,.465,'43494e','Metal')
        t.wall(x,y,.183,4.01,1.071)
        m.produce()

def shelter(t):
    # A glass-roofed jeepney / bus waiting shed near, but off, the crossing.
    a=0 if t.city=='davao' else pi
    x,y=turn(0,0,a,40.8,t.half[1]+1.302)
    m=t.mesh('Waiting shed','plaza',(x,y,0),a)
    for s in (-1,1):
        for q in (-1,1):
            m.box(2.168*s,.695*q,1.528,.088,.101,2.769,'435359','Metal')
            m.box(2.168*s,.695*q,.247,.149,.157,.251,'a6a398')
            t.wall(*turn(x,y,a,2.168*s,.695*q),.149,.16,2.91)
        m.box(2.168*s,0,2.907,.114,1.882,.138,'435359','Metal',pitch=.049)
        m.box(1.04*s,.576,1.653,2.012,.067,2.183,'62797a','Showroom')
        m.box(1.08*s,.366,.363,.104,.438,.431,'454751','Metal')
    m.box(0,0,2.983,4.92,1.977,.09,'608188','Glass',pitch=.048)
    for i in range(9):m.box(i*.57-2.28,0,3.045,.04,2.012,.041,'606864','Metal',pitch=.048)
    m.box(0,-.926,2.872,4.915,.139,.276,'155b57','Enamel')
    m.box(0,.621,1.451,4.409,.113,.121,'8a999c','Metal')
    for i in range(4):m.box(0,.15+i*.103,.598,3.437,.089,.065,'986541')
    t.sign('PALMA   /   04' if t.city=='davao' else 'NINTH   /   12','',*turn(x,y,a,0,-1.007),2.874,2.23,.241,a,'155b57')
    t.wall(*turn(x,y,a,0,.622),4.4,.117,2.894)
    t.wall(*turn(x,y,a,0,.337),3.42,.443,.642)
    m.produce()

def repairs(t):
    # Recessed utility covers, seams and weathered sectors. Outside traffic stop lines.
    m=t.mesh('Service ironwork','streets')
    for k in range(4):
        a=k*pi/2
        w=t.half[k%2]
        for j in (18,39):
            x,y=turn(0,0,a,w-.954,j)
            for r,z,c in [(.465,.014,'393333'),(.411,.018,'765f50'),(.385,.022,'4c4a43')]:
                m.tube((x,y,z-.003),(x,y,z),r,c,'Metal',16)
            for i in range(-4,5):
                m.slab(x,y+i*.078,.024,.68-.026*i*i,.023,'242729','Metal')
    m.produce()
    for s in (-1,1):
        x,y=29.937*s,-(t.half[1]+1.134)*s
        m=t.mesh('Utility works','plaza',(x,y,0))
        for i in (-1,1):
            m.box(.764*i,0,.44,.086,.11,.589,'424341','Metal')
            m.box(.764*i,0,.208,.274,.638,.117,'393735')
        m.box(0,0,.861,1.993,.187,.427,'ddd1a9')
        for j in range(6):m.box(-.793+j*.301,0,.857,.15,.197,.396,'cd6131','Enamel',roll=.27)
        for q in (-1,1):
            p=q*1.318
            m.box(p,0,.192,.361,.367,.079,'303135')
            m.tube((p,0,.228),(p,0,.788),.173,'d96020','Enamel',10,.048)
            m.tube((p,0,.464),(p,0,.584),.129,'f0efe3','Enamel',10,.098)
        t.wall(x,y,2.96,.484,1.085)
        m.produce()
