"""Modular LED signal hardware, axes in metres. The active displays are
instanced independently by the traffic controller on the negative Y face."""
from geometry import Mesh,sin,cos,pi

IRON='39444b'
TRIM='596468'
HARD='979f9e'
BLACK='181d22'

def housing(m,x,z,r,near):
    # Annular lens seat, drainage gap below a rolled visor and retaining nuts.
    for d,delta,color in [(0,.04,TRIM),(.018,.023,BLACK),(.028,.009,IRON)]:
        m.tube((x,-.179-d,z),(x,-.197-d,z),r+delta,color,'Metal',20 if near else 9)
    def rim(a,t):
        return (x+sin(a)*(r+.03),-.211-(.097+.184*cos(a))*t,z+cos(a)*(r+.03))
    steps=14 if near else 6
    for j in range(steps):
        lo,hi=((i/steps-.5)*3.72 for i in (j,j+1))
        m.face([rim(lo,0),rim(lo,1),rim(hi,1),rim(hi,0)],BLACK,'Metal')
        if near:
            m.face([rim(lo,.958),rim(lo,1.012),rim(hi,1.012),rim(hi,.958)],TRIM,'Metal')
    if near:
        for s in (-1,1):
            m.tube((x+.249*s,-.192,z),(x+.249*s,-.207,z),.014,HARD,'Metal',6)

def signals():
    for near in [True,False]:
        key='' if near else 'Low'
        p=Mesh('SignalPole'+key,'plants')
        p.tube((0,0,.168),(0,0,5.82),.124,IRON,'Metal',14 if near else 7,.069)
        p.tube((0,0,.148),(0,0,.331),.305,'9c9991','Stone',10,.238)
        p.box(0,0,.351,.368,.368,.053,TRIM,'Metal')
        p.box(0,.126,1.172,.346,.31,.742,'636e71','Metal')
        p.box(0,.292,1.172,.299,.032,.683,TRIM,'Metal')
        p.box(0,-.04,2.78,.465,.385,.594,BLACK,'Metal')
        p.box(0,-.208,3.07,.468,.373,.036,IRON,'Metal')
        p.tube((0,-.223,2.78),(0,-.244,2.78),.189,TRIM,'Metal',14)
        p.tube((0,0,4.88),(-1.156,0,5.44),.044,IRON)
        if near:
            for i in (-1,1):
                for j in (-1,1):
                    p.tube((i*.144,j*.144,.369),(i*.144,j*.144,.425),.023,HARD,'Metal',6)
                p.box((.109*i),.31,1.078,.02,.029,.129,HARD,'Metal')
                p.tube((.066*i,.169,.354),(.066*i,.169,.931),.026,BLACK,'Rubber')
            for z in [.441,1.673,2.496,3.018,4.846,5.387,5.819]:
                p.tube((0,0,z),(0,0,z+.049),.088+.053*(1-z/6),TRIM,'Metal',11)
            for k in range(4):p.box(0,.316,1.328+k*.033,.196,.027,.012,BLACK,'Metal')
            for z in (4.021,4.104):p.tube((0,0,z),(0,0,z+.057),.115,HARD,'Metal',10)
        p.produce()
        h=Mesh('SignalHead'+key,'plants')
        h.box(0,0,5.06,.569, .374,1.586,BLACK,'Metal')
        h.box(0,.089,5.06,.704,.034,1.739,IRON,'Metal')
        h.box(-.59,0,5.56,.558,.374,.552,BLACK,'Metal')
        h.box(-.014,.24,5.071,.139,.159,1.461,TRIM,'Metal')
        for i in range(3):housing(h,0,5.56-i*.503,.184,near)
        housing(h,-.59,5.56,.184,near)
        if near:
            for s in (-1,1):
                h.box(s*.335,.067,5.06,.013,.012,1.697,'d6c898','Enamel')
                h.box(0,.064,5.06+s*.853,.679,.014,.014,'dbcda6','Enamel')
                h.box(0,.244,5.423+s*.142,.237,.209,.047,HARD,'Metal')
            # Strain relief and rear cabling.
            for j in range(8):
                def wire(i):return (-.57+i*.069,.216+.123*sin(i*pi/8),5.39-.27*sin(i*pi/8))
                h.tube(wire(j),wire(j+1),.015,'14191c','Rubber',5)
            for z in [4.318,4.816,5.32,5.79]:h.box(0,.195,z,.517,.066,.024,TRIM,'Metal')
        h.produce()
