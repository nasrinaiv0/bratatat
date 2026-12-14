"""Tropical street planting in metres. Curved, folded leaflets are real geometry."""
from geometry import Mesh,Vector,shade,pi,sin,cos
from random import Random

Z=Vector((0,0,1))
def axis(a):return Vector((cos(a),sin(a),0))

def stem(m,path,radii,tint,n=7,scars=False):
    # Transport the section frame around a changing tangent, so branch bases
    # flare into the parent instead of meeting at a visible cylinder cap.
    prev=None
    normal=None
    for k,(p,r) in enumerate(zip(path,radii)):
        tangent=(path[min(k+1,len(path)-1)]-path[max(k-1,0)]).normalized()
        if normal is None:normal=tangent.orthogonal().normalized()
        side=tangent.cross(normal).normalized()
        normal=side.cross(tangent).normalized()
        ring=[]
        for i in range(n):
            a=i*2*pi/n
            wobble=1+.056*sin(3*a+k*.39)+.029*cos(5*a-k*.47)
            scar=(.021*sin(a*2+k*.051)+.014*sin(a*5+k*.176)) if scars and k>2 else 0
            ring.append(p+(normal*cos(a)+side*sin(a))*r*wobble+tangent*scar)
        if prev:
            for i in range(n):
                tone=shade(tint,(.86 if scars and k%2==0 else 1)*(.86+.117*cos(3*i+k*.73)))
                m.face([prev[i-1],prev[i],ring[i],ring[i-1]],tone,'Bark')
        prev=ring
    m.face(ring,tint,'Bark')

def blade(m,start,tip,w,rise,tilt,col,rng,detail=True):
    spine=tip-start
    side=spine.cross(Z).normalized()
    if side.length<.1:side=Vector((1,0,0))
    side=(side+Z*tilt).normalized()
    center=start+spine*rng.uniform(.39,.58)+Z*rise
    l,r=center-side*w,center+side*(w*rng.uniform(.78,1.14))
    # UV0 carries a blade's across coordinate, an integer phase bucket
    # and its independent bending weight. The glTF exporter flips V.
    offset=6+2*((len(m.faces)*13)%47)
    def face(points,coords,tint):
        m.face(points,shade(col,tint),'Leaves',[(offset+u,1-v) for u,v in coords])
    base,apex,mid=(.5,0),(.5,1),(.5,.47)
    left,right=(.033,.46),(.967,.46)
    if m.name in ('RainTree','RainTreeB'):
        # Taper both ends, keep an asymmetric curl to catch the sunlight
        # and fold the larger lamina along the central vein.
        collar=start.lerp(center,.432)+Z*w*.083
        outer=center.lerp(tip,.532)+Z*w*.168
        lp,rp=collar-side*w*.71,collar+side*w*.758
        le,re=outer-side*w*.695,outer+side*w*.72
        pts=[start,lp,l,le,tip,re,r,rp]
        coords=[base,(.164,.21),left,(.175,.746),apex,(.839,.746),right,(.858,.21)]
        if detail:
            ridge=center+Z*w*.355
            for i in range(8):
                face([pts[i],pts[(i+1)%8],ridge],[coords[i],coords[(i+1)%8],mid],
                     (.83,.93,.972,1.044,1.123,1.066,1.033,.965)[i])
        else:
            for j,ids in enumerate([(0,1,7),(7,1,2),(7,2,6),(6,2,3),(6,3,5),(3,4,5)]):
                face([pts[i] for i in ids],[coords[i] for i in ids],.835+j*.052)
    elif detail:
        ridge=center+Z*w*.37
        face([start,l,ridge],[base,left,mid],.87)
        face([start,ridge,r],[base,mid,right],1)
        face([ridge,l,tip],[mid,left,apex],1.02)
        face([r,ridge,tip],[right,mid,apex],1.08)
    else:face([start,l,tip,r],[base,left,apex,right],1)

def cluster(m,rng,o,angle,size,col,count,fine=True):
    for i in range(count):
        yaw=angle+i*2.399+rng.uniform(-.42,.42)
        spread=rng.uniform(.51,1.06)*size
        t=o+axis(yaw)*spread+Z*size*rng.uniform(-.64,.78)
        tint=shade(col,rng.uniform(.76,1.14)+.16*(t.z-o.z)/size)
        blade(m,o,t,.209*spread,.13*size,rng.uniform(-.67,.67),tint,rng,fine)

def coconut(variant):
    rng=Random(6712+variant*3)
    m=Mesh(('Palm','PalmB')[variant],'plants')
    height=5.89+variant*.56
    bend=.27+variant*.84
    def pt(f):
        return Vector((bend*f**1.7+.22*sin(f*pi),.168*sin(f*3.92),height*f))
    path=[];radii=[]
    for i in range(26):
        f=(i+.27*sin(i*2.47))/26
        r=.133+.051*(1-f)+.082*max(0,1-f*7)**2
        path.extend([pt(f),pt(f+.004+.0027*cos(i))])
        radii.extend([r+.009+.005*cos(i),r])
    path.append(pt(1));radii.append(.124)
    stem(m,path,radii,'a08b72',11,True)
    for j in range(8):
        direction=axis(j*2.39)
        stem(m,[Z*.31, Z*.16+direction*.21,direction*rng.uniform(.31,.54)+Z*.112],[.096,.086,.021],'735d40',5)
    crown=pt(1)
    for j in range(21):
        a=j*2.4+rng.uniform(-.15,.15)
        u=axis(a);v=axis(a+pi/2)
        rank=j/20
        length=(2.06+1.34*sin(pi*rank))*rng.uniform(.83,1.11)
        up=-2.47+4.58*rank
        curl=rng.uniform(.67,1.23)
        skew=rng.uniform(-.53,.53)
        def rib(f):
            return crown+u*(length*f)+v*(skew*f*f)+Z*(up*f+sin(pi*f)*curl)
        color='857039' if j==0 else rng.choice(['366539','588745','608b34','4b7832','779648','27572d'])
        stem(m,[rib(k/9) for k in range(10)],[.046-.041*k/9 for k in range(10)],'859347',4)
        for i in range(23):
            f=.074+i*.0389
            length2=(.56+.13*sin(a))*sin(f*pi)**.57
            for s in (-1,1):
                if rng.random()<.024:continue
                t=f+rng.uniform(-.009,.009)
                o=rib(t)
                w=length2*rng.uniform(.85,1.11)
                tip=o+u*(w*(.31+f*.69))+v*(w*s)+Z*(-w*rng.uniform(.44,.99))
                blade(m,o,tip,.073*(1-f*.46),w*.19,rng.uniform(-.45,.47),shade(color,.69+.29*f+rng.random()*.19),rng)
        stem(m,[crown-Z*.36,crown+u*.12-Z*.16,crown+u*.32+Z*.08],[.042,.072,.021],'866533',5)
    for i in range(7):
        p=crown+axis(i*2.4)*rng.uniform(.19,.37)-Z*rng.uniform(.14,.37)
        stem(m,[p-Z*.138,p-Z*.066,p+Z*.048,p+Z*.143],[.045,.105,.121,.029],'9e9643',7)
    m.produce()

def raintree(variant=0,mid=False):
    rng=Random(419+variant*599)
    m=Mesh('RainTreeMid' if mid else ('RainTree','RainTreeB')[variant],'plants')
    path=[Vector(o) for o in [(0,0,0),(.013,.013,.198),(.08,.012,.84),(.037,.067,1.54),(.096,.12,2.18),(.27,.13,2.92)]]
    stem(m,path,[.387,.308,.218,.191,.17,.104],'795e46',8 if mid else 13)
    if not mid:
        for i in range(8):
            u=axis(i*2.399)
            stem(m,[Z*.48,Z*.22+u*.211,Z*.148+u*.55,Z*.11+u*.74],[.12,.11,.063,.022],'6c5038',5)
    for j in range(9 if mid else 12):
        a=j*2.399+rng.uniform(-.23,.23)
        outward=axis(a)
        length=rng.uniform(.92,2.47)
        h=5.89-.79*length+rng.uniform(-.38,.21)
        base=path[3].lerp(path[5],.24+j*.054)
        end=outward*length+Z*h
        bend=base.lerp(end,.47)+Z*.393
        stem(m,[base,bend,end],[.113,.064,.024],'6a533d',5 if mid else 7)
        col=rng.choice(['395932','397038','5c8336','4f7632','628435','477043'])
        for k in range(5 if mid else 9):
            theta=a+k*2.399
            p=end+axis(theta)*rng.uniform(.36,1.125)+Z*rng.uniform(-.09,.84)
            if not mid:
                stem(m,[bend.lerp(end,.73),p.lerp(end,.43)+Z*.09,p],[.043,.026,.009],'685137',4)
            cluster(m,rng,p,theta,.69 if mid else .5,col,10 if mid else 12,False)
            if not mid:
                for i in range(3):
                    yaw=theta+i*2.39
                    q=p+axis(yaw)*.34+Z*rng.uniform(-.19,.22)
                    # Never leave an unattached spray floating next to a twig.
                    n=axis(yaw+pi*.5)*.007
                    m.face([p-n,p+n,q+n*.39,q-n*.39],'766431','Bark')
                    cluster(m,rng,q,yaw,rng.uniform(.185,.37),shade(col,1.06),7)
    m.produce()

def groundcover(name):
    rng=Random(534+len(name))
    m=Mesh(name,'plants')
    if name=='Vine':
        for i in range(7):
            x=rng.uniform(-.56,.56)
            l=rng.uniform(.29,1.34)
            for j in range(9):
                p=Vector((x+.045*sin(j),-.03*j,-l*j/9))
                cluster(m,rng,p,i,.118,'628744',4)
    elif name=='Grass':
        for i in range(104):
            a=i*2.399
            p=axis(a)*rng.uniform(.04,.48)
            h=rng.uniform(.084,.392)
            blade(m,p,p+axis(a+.17)*h*.56+Z*h,.013,.041,rng.random(),rng.choice(['97a652','99a44a','83943e','789547']),rng,False)
    else:
        for i in range(24):
            a=i*2.39
            p=axis(a)*rng.uniform(.012,.316)+Z*rng.uniform(.14,.56)
            stem(m,[Z*.04,p],[.011,.003],'857141',3)
            cluster(m,rng,p,a,rng.uniform(.167,.289),rng.choice(['629044','407337','4c6238','788839']),8)
    m.produce()
def plant_kit():
    for i in range(2):
        coconut(i)
        raintree(i)
    raintree(mid=True)
    for name in ('Shrub','Grass','Vine'):groundcover(name)
