from geometry import *
import random, json

def palm(simple=False):
    rng=random.Random(61)
    m=Mesh('PalmLow' if simple else 'Palm','plants')
    # Broad arching fronds with a folded midrib. Silhouettes are real triangles.
    parts=3 if simple else 8
    def pole(i):
        t=i/parts
        return (.65*t*t+.12*t,.11*t,5.45*t)
    for j in range(parts):
        m.tube(pole(j),pole(j+1),.189-.068*j/parts,'957052' if j%2 else '806348','Stone',6,.166-.064*j/parts)
    for j in range(8 if simple else 14):
        a=2.4*j
        length=(2.31+rng.random()*.93)
        width=.28+rng.random()*.24
        up=(j%5)*.39-1.12
        c=rng.choice(['36794c','559141','55793e','466f35','87a33e','679442','376332'])
        def pt(t,d,rise=0):
            r=t*length
            return (.77+cos(a)*r+sin(a)*d,.11+sin(a)*r-cos(a)*d,5.45+sin(t*pi)*.71+up*t+rise)
        N=3 if simple else 7
        for i in range(N):
            t=i/N;u=(i+1)/N
            for s in (-1,1):
                q=s*width*sin(pi*(i+.43)/N)**.6
                v=[pt(t,0),pt(min(1,t+.087),q,-.19),pt(min(1,u+.071),q*.73,-.21),pt(u,0)]
                if s<0:v.reverse()
                m.face(v,shade(c,.89+.18*rng.random()),'Leaves')
        if not simple:
            m.tube(pt(0,0),pt(.32,0),.047,'6b773b','Stone',4,.021)
    m.produce()

def shade_tree(simple=False):
    rng=random.Random(4472)
    m=Mesh('RainTreeLow' if simple else 'RainTree','plants')
    m.tube((0,0,0),(.05,0,2.5),.246,'644539','Stone',7,.137)
    for i in range(5 if simple else 9):
        a=i*2.4
        r=rng.uniform(.4,1.8)
        p=Vector((cos(a)*r,sin(a)*r,3.65+rng.uniform(-.23,1.31)))
        q=tuple(p)
        m.tube((0,0,1.65),q,.102,'624b40','Stone',5,.047)
        c=rng.choice(['397a51','5f984e','548550','39683f','7b9e50'])
        layers=3 if simple else 5
        def leaf(t,h):
            radius=1.47*sin(h*pi)
            k=1+rng.uniform(-.15,.14)
            return tuple(p+Vector((cos(t)*radius*k,sin(t)*radius*k,(h-.5)*2.17)))
        n=6 if simple else 11
        rings=[[leaf(j*pi*2/n,k/layers) for j in range(n)] for k in range(layers+1)]
        for j in range(n):
            for k in range(layers):
                one,two=rings[k:k+2]
                vertices=[one[j-1],one[j],two[j],two[j-1]]
                if k==0:vertices.pop(0)
                if k==layers-1:vertices.pop()
                m.face(vertices,shade(c,.69+.46*k/layers+rng.random()*.18),'Leaves')
    m.produce()

def lamp():
    m=Mesh('Lamp','plants')
    pole='39454d'
    m.tube((0,0,.16),(0,0,6.9),.117,pole,'Metal',9,.055)
    m.tube((0,0,.14),(0,0,1.08),.17,'555b69','Metal',8,.142)
    m.tube((0,0,6.64),(1.56,0,7.35),.061,pole)
    m.tube((0,0,6.32),(1.12,0,7.14),.032,pole)
    m.box(1.87,0,7.36,1.06,.35,.14,'454753','Metal')
    m.box(1.89,0,7.27,.87,.29,.058,'ffebc0','Light')
    m.box(.45,0,4.88,.849,.067,2.23,'1a655e','Stone')
    m.box(.45,-.054,5.08,.48,.087,.48,'f8f3cc','Stone',roll=.785)
    for k in range(3):m.box(.45,-.05,4.5-k*.135,.48-k*.08,.092,.051,'feca42')
    m.produce()

def wheel():
    m=Mesh('Wheel','vehicles')
    for (nn,w,r,c) in [(16,.77,1,'191f28'),(14,.81,.66,'384151'),(12,.84,.5,'999ea7'),(8,.87,.29,'1e2a32')]:
        m.tube((-w*.5,0,0),(w*.5,0,0),r,c,'Stone',nn)
    for s in (-1,1):
        for j in range(5):
            a=j*2*pi/5
            m.box(.44*s,.38*sin(a),.38*cos(a),.06,.093,.465,'c7c8c2','Stone',pitch=-a)
    m.produce()

def vehicle(idx,title,L,W,H,paint):
    m=Mesh(title,'vehicles')
    tire='1a232d'
    edge='293343'
    trim='c4c6c9'
    glass='243b50'
    r=.33 if idx not in (3,7) else .437
    Z=W/2;Y=L/2
    if idx==4:
        m.box(0,.08,.64,.46,1.41,.43,paint,'Stone')
        m.box(0,-.26,.93,.44,.91,.18,tire)
        m.box(0,-.83,1.07,.62,.55,.49,'ed971a')
        m.box(0,.62,.92,.51,.43,.49,edge,pitch=.24)
        m.box(0,.823,.928,.28,.093,.19,'fdf1d8')
        m.box(0,.55,1.19,.85,.064,.074,'787984')
        for s in (-1,1):
            m.tube((.087*s,.68,.32),(.087*s,.43,1.1),.042,trim,'Stone')
            m.tube((.087*s,-.68,.32),(.087*s,0,.91),.043,'4b5663','Stone')
        m.produce()
        return [0,.71,r,0]
    if idx in (0,1,5):
        profile=[(-1,.25,.82),(-.95,.74,.93),(-.54,.86,1),(-.29,.98,1),(.21,.98,.978),(.49,.67,.98),(.88,.6,.96),(.996,.49,.885),(.996,.27,.83)]
        if idx==5:profile[1:4]=[(-.94,.6,.98),(-.12,.6,.98),(-.08,.98,1)]
        if idx==1:profile[1:4]=[(-.998,.74,.99),(-.86,.96,.99),(-.29,1,1)]
        rings=[]
        for i,(y,h,w) in enumerate(profile):
            z=h*H
            roofW=w*(.81 if h>.85 else .97)
            f=min(z*.81,.54*H)
            rings.append([(side*Z*wx,y*Y,v) for side,wx,v in [(-1,w*.94,.25),(-1,w,f),(-1,roofW,z-.063),(-1,roofW*.92,z),(1,roofW*.92,z),(1,roofW,z-.063),(1,w,f),(1,w*.94,.25)]])
        for i in range(len(rings)-1):
            for j in range(8):
                color=paint
                if j in (1,5) and i in (2,3,4):color=glass
                if i in (2,4) and j in (2,3,4):color=glass
                if j==7:color=tire
                m.face([rings[i][j-1],rings[i][j],rings[i+1][j],rings[i+1][j-1]],color)
        m.face(rings[0][::-1],edge)
        m.face(rings[-1],edge)
        for sign in (-1,1):
            x=Z*sign
            m.box(x*.92,-.043,H*.753,.068,.105,H*.41,edge,roll=-sign*.2)
            m.box(x*.983,.297*L,H*.65,.247,.16,.107,paint)
            m.box(x*.97,-.14,.41,.056,.56*L,.106,tire)
            for yy in (-.34,.05):m.box(x*.976,L*yy,.824,.055,.194,.045,trim)
    else:
        van=idx in (2,6)
        m.box(0,0,H*.44,W,.97*L,H*.64,paint)
        m.box(0,-L*.059,H*.66,W*.88,L*.87,H*.61,glass)
        m.box(0,-L*.067,H*.952,W*.98,L*.884,H*.082,paint)
        m.box(0,Y*.83,H*.57,W*.91,L*.27,H*.45,glass,pitch=.066)
        m.box(0,Y*.884,H*.38,W*.991,L*.204,H*.19,paint)
        if van:
            m.box(0,-L*.143,H*.71,W*.965,.65*L,H*.53,paint)
            m.box(0,-Y,H*.574,W*.867,.047,H*.7,edge)
        for sign in (-1,1):
            x=Z*sign
            m.box(x,0,H*.49,.068,L*.92,.13,'ffb132' if idx!=6 else 'e54545')
            if not van:
                m.box(x*.997,-.13,H*.723,.078,L*.84,H*.311,glass)
                for i in range(7):
                    m.box(x*1.022,L*(-.42+i*.129),H*.738,.074,.18,H*.32,edge if idx==7 else trim)
            if idx==6:m.box(x*.97,-.42,1.6,.084,1.61,.35,'bf212c')
        if idx==6:
            m.box(0,Y*.43,H*.984,1.28,.38,.19,'df2c4f')
            m.box(.32,Y*.43,H*1.008,.52,.41,.22,'3d4ecc')
    m.box(0,Y-.09,.46,W*.87,.17,.36,edge)
    m.box(0,Y+.027,.5,W*.33,.04,.169,trim)
    for s in (-1,1):
        m.box(s*W*.325,Y-.023,.637,W*.219,.133,.131,'f9f6d3')
        m.box(s*W*.34,-Y,.678,W*.204,.09,.132,'af2332')
    m.produce()
    return [Z*.92,L*.329,r,1]

def build():
    from incidents import accident_props
    accident_props()
    palm()
    palm(True)
    shade_tree()
    shade_tree(True)
    lamp()
    wheel()
    rows=[]
    for i,info in enumerate([('Sedan',4.28,1.81,1.51,'cfd2dc'),('Crossover',4.53,1.89,1.78,'357699'),
         ('Parcel',5.25,2.04,2.45,'eead40'),('Transit',8.21,2.39,3.13,'248488'),('Scooter',2.26,.72,1.25,'d74839'),
         ('Utility',4.92,1.92,1.76,'bfc1b2'),('Response',5.44,1.98,2.56,'f5eee5'),('Shield',5.06,2.24,2.39,'4b585e')]):
        name,L,W,H,color=info
        rows.append(dict(name=name,length=L,width=W,height=H,paint=color,axles=vehicle(i,*info)))
    (ROOT/'src/traffic/fleet.json').write_text(json.dumps(rows,separators=(',',':'))+'\n')
    for group in ('plants','vehicles','incident'):export(PUBLISH/'shared',group)
    for i,o in enumerate(collection('plants').objects):o.location.x=i*7
    for i,o in enumerate(collection('vehicles').objects):o.location=(i*4,-8,0)
    for i,o in enumerate(collection('incident').objects):o.location=(i*5,-13,0)
    save_master(SOURCE/'shared','city_kit.blend',at=(18,-28,11),target=(14,0,1.8))

