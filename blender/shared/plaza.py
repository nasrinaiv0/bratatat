from town import *

def market_stalls(t,side):
    stand=t.mesh('Fruit arcade','plaza')
    for k,(bg,tint) in enumerate([('ce7442','f9d648'),('168a82','84bc51'),('cb4443','ea6540')]):
        x=side*39.9
        y=31.71+k*6
        stand.box(x,y,3.12,5.21,5.4,.139,bg,pitch=.06)
        for col in range(5):
            stand.box(x-2.58*side,y-2.18+1.09*col,2.98,.24,1.09,.43,bg if col%2 else 'f6f1d7')
        for a in (-1,1):
            for b in (-1,1):stand.box(x+a*2.34,y+b*2.21,1.59,.09,.09,2.93,'475052','Metal')
        stand.box(x-side*1.33,y,.62,1.59,4.41,1.18,'805a42')
        t.wall(x-side*1.33,y,1.71,4.4,1.26)
        for j in range(4):
            ty=y-1.53+j*1.04
            stand.box(x-1.34*side,ty,1.22,1.28,.95,.12,'a3734c')
            for q in range(4):
                stand.tube((x-1.86*side+.38*q*side,ty,1.26),(x-1.86*side+.38*q*side,ty,1.53),.212,shade(tint,.8+t.rng.random()*.24),'Stone',6,.17)
    stand.produce()

def plaza(t,x,y,axis=1):
    m=t.mesh('Promenade','plaza',(x,y,0))
    for i in (-1,1):
        m.box(i*3.98,0,.44,.99,4.23,.65,'838080')
        m.box(i*3.98,0,.8,1.11,4.41,.119,'bf8954')
        for j in range(5):m.slab(i*3.98-.42+j*.21,0,.865,.021,4.34,'644837')
        t.wall(x+i*3.98,y,1.12,4.35,.89)
        for s in (-1,1):
            m.box(i*3.98,s*3.88,.42,1.62,1.69,.6,'e1dfd6')
            m.box(i*3.98,s*3.88,.75,1.32,1.36,.13,'535c36')
            t.plant(x+i*3.98,y+s*3.88,0,.9+t.rng.random()*.24)
            t.wall(x+i*3.98,y+s*3.88,1.65,1.7,.74)
    m.produce()

def parking(t,x,y,w=4):
    m=t.mesh('Loading bays','plaza',(x,y,0))
    m.slab(0,0,.165,2.58*w+.7,5.71,'565b61')
    for i in range(w+1):m.slab(2.58*(i-w/2),0,.192,.09,5.6,'faf6cb')
    for i in range(w):
        x1=2.58*(i-w/2+.5)
        m.box(x1,2.1,.224,1.81,.34,.18,'f5bd44')
        if i%2==0:
            t.data['docks'].append([x+x1,y,pi,1 if i%4==0 else 0])
            t.wall(x+x1,y,1.86,4.46,1.72)
    m.produce()

def utility_lines(t):
    p=t.mesh('Service drops','plaza')
    for side in (-1,1):
        x=8.47*side
        last=None
        for y in (-46,-24,-11,11,24,46):
            p.tube((x,y,.13),(x,y,8.15),.137,'747471','Stone',8,.076)
            t.wall(x,y,.28,.28,8.2)
            p.box(x,y,7.69,1.64,.079,.119,'43464e')
            p.box(x+.18,y,6.63,.55,.55,.79,'8d969e')
            p.box(x+.18,y,7.05,.594,.61,.058,'56595f','Metal')
            for j in range(6):
                p.box(x+.464,y+.076*j-.202,6.63,.055,.033,.539,'686c6e','Metal')
            for z in (6.311,6.99,7.65):
                p.tube((x,y,z),(x,y,z+.045),.136,'434347','Metal',9)
            for k in range(3):
                tx=x+(k-1)*.67
                p.box(tx,y,7.811,.109,.101,.241,'333442')
                for j in range(3):
                    p.tube((tx,y,7.781+j*.051),(tx,y,7.802+j*.051),.082,'817363','Enamel')
                if last is not None:
                    for q in range(6):
                        def point(j):
                            return (tx,last+(y-last)*j/6,7.91-(.37+k*.082)*sin(pi*j/6))
                        p.tube(point(q),point(q+1),.019,'252832','Cable',4)
            last=y
    p.produce()

