"""Sculptures for the fictional Ninth Grove LED walls. Face local -Y."""
from geometry import Mesh,pi,sin,cos,shade,export,save_master,SOURCE,PUBLISH

def ellipsoid(m,x,z,d,w,h,depth,col,mat='Paint',n=24,bands=14):
    # Bend around the centreline in the horizontal plane.
    def point(i,j):
        latitude=(j/bands-.5)*pi
        a=2*pi*i/n
        return (x+w*cos(a)*cos(latitude),-d+depth*sin(a)*cos(latitude),z+h*sin(latitude))
    for j in range(bands):
        for i in range(n):
            pts=[point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1)]
            if j==0:pts.pop(0)
            if j==bands-1:pts.pop()
            tint=col(i,j) if callable(col) else col
            m.face(pts,shade(tint,.77+.23*j/bands),mat)

def badge(m,points,z,thickness,front,side='252448',mat='Light'):
    a=[(x,-z,y) for x,y in points]
    b=[(x,-z+thickness,y) for x,y in points]
    m.face(a,front,mat)
    m.face(b[::-1],side,'Paint')
    for j in range(len(a)):
        m.face([a[j-1],a[j],b[j],b[j-1]],side,'Metal')

def volt():
    m=Mesh('VoltCat','marquee')
    for s in (-1,1):
        def ear(p):return [(s*x,y) for x,y in p]
        badge(m,ear([(.29,.417),(.95,1.12),(1.018,.074)]),.108,.41,'23204a','282956','Paint')
        badge(m,ear([(.449,.426),(.87,.909),(.908,.278)]),.14,.061,'caabff')
        badge(m,ear([(.559,.422),(.84,.786),(.837,.272)]),.15,.031,'7340ff')
        ellipsoid(m,s*.917,-.049,0,.153,.35,.247,'7563da','Metal',14,9)
        ellipsoid(m,s*1.026,-.049,.028,.071,.254,.18,'c3ff42','Light',12,8)
    ellipsoid(m,0,-.04,0,1,.791,.589,'6963bc','Paint',32,18)
    ellipsoid(m,0,-.093,.23,.934,.658,.461,'15142e','Paint',32,16)
    for s in (-1,1):
        badge(m,[(s*x,y) for x,y in [(.138,.061),(.666,.252),(.548,-.062),(.361,-.141),(.237,-.129)]],.679,.217,'c4ff20')
        for j in range(2):
            u=.551+j*.054
            m.tube((s*u,-.629,-.223-j*.098),(s*(u+.354),-.543,-.167-j*.164),.015,'e0feff','Light',6)
    badge(m,[(-.089,-.201),(.089,-.201),(0,-.288)],.709,.12,'81f9ff')
    badge(m,[(.03,.659),(-.197,.323),(-.052,.331),(-.107,.158),(.192,.453),(.059,.453),(.187,.659)],.639,.416,'d5ff32')
    return m.produce()

def aquila():
    m=Mesh('Aquila','marquee')
    tones=['c34d4a','f78652','ffbc65','f7d2b5','863058','d7555c']
    ellipsoid(m,0,0,0,.671,.668,.671,lambda i,j:tones[int((j+.85*sin(i*pi/8+j*.4))*.66)%6],'Paint',32,24)
    for r,w,c in [(.869,.034,'fce7b2'),(.928,.182,'ffac68'),(1.13,.026,'fff0c4'),(1.2,.044,'ffd792')]:
        def point(i,r):
            a=i*pi/32
            return (r*cos(a),r*sin(a),.35*r*cos(a)+.21*r*sin(a))
        for i in range(64):
            m.face([point(i,r),point(i+1,r),point(i+1,r+w),point(i,r+w)],c,'Light')
    ellipsoid(m,-.853,.574,.76,.138,.138,.138,'ffde96','Metal',16,10)
    return m.produce()

def koi():
    m=Mesh('Koi','marquee')
    rings=[(-.89,.086),(-.724,.113),(-.43,.239),(-.118,.36),(.187,.42),(.48,.383),(.71,.312),(.892,.174),(.947,.074)]
    prev=None
    for j,(x,r) in enumerate(rings):
        sections=[(x,.716*r*sin(i*pi/10),r*cos(i*pi/10)) for i in range(20)]
        if prev:
            for i in range(20):
                c='ffe8bf' if j in (1,4) or (i in range(8,13) and j!=5) else 'ff6828' if (j+i)%5 else 'ff9c28'
                m.face([prev[i-1],prev[i],sections[i],sections[i-1]],c,'Paint')
        prev=sections
    m.face(prev,'ad3229','Paint')
    for s in (-1,1):
        badge(m,[(-.75,.05*s),(-.967,.333*s),(-1.393,.61*s),(-1.137,.048*s),(-.77,-.052*s)],.048,.063,'ff8a36')
        ellipsoid(m,.667,.096,.232*s,.09,.095,.048,'ffb745','Light',16,10)
        ellipsoid(m,.69,.096,.273*s,.055,.057,.037,'11182a','Paint',12,8)
        ellipsoid(m,.708,.109,.303*s,.016,.016,.017,'fefff8','Light',9,6)
        for j in range(8):
            m.tube((.42,-s*.26,-.072),(-.079+j*.031,-s*(.372+j*.037),-.267-j*.045),.048,'ff9a42','Paint',5,.013)
    badge(m,[(-.54,.145),(-.21,.53),(.29,.566),(.46,.267)],.033,.05,'ff9334')
    return m.produce()

def build():
    models=[volt(),aquila(),koi()]
    export(PUBLISH/'bgc','marquee')
    for x,o in zip((-3,0,3),models):o.location.x=x
    save_master(SOURCE/'bgc','marquee.blend',(0,-6,0),(0,0,0))
