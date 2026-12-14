"""Player transport shares materials and wheel bearings with city traffic."""
from automotive import Mesh,pi,cos,sin,ALLOY,BLACK,GLASS,body,motorbike

def jeepney():
    m=Mesh('Harana','vehicles')
    gold='d99b32'
    red='9d3231'
    m.box(0,0,.411,1.45,4.28,.24,BLACK,'Rubber')
    m.box(0,-.663,.862,1.931,3.041,.869,gold,'Paint')
    m.box(0,.376,1.568,1.866,.947,.681,GLASS,'AutoGlass')
    m.box(0,1.417,.829,1.447,1.368,.578,ALLOY,'Metal')
    for i in range(12):
        a=pi*(i/11-.5)
        m.box(.697*sin(a),1.43,1.069+.113*cos(a),.693*(cos(a)*.341+.096),1.3,.049,ALLOY,'Metal',roll=.11*a)
    # Ribbed canopy and curved rain gutters.
    for i in range(-6,6):
        def point(n,y):
            return (1.021*n/6,y,2.1-.151*(n/6)**4)
        m.face([point(i,-2.233),point(i+1,-2.233),point(i+1,.974),point(i,.974)],ALLOY,'Metal')
    m.box(0,.89,1.893,1.876,.122,.251,red,'Enamel')
    for i in range(2):
        m.box(0,.966,1.851+.077*i,1.266-.229*i,.033,.041,'f9d773','Enamel')
    for i in range(-6,7):
        m.box(i*.084,2.144,.838,.041,.064,.506,ALLOY,'Metal')
    for s in (-1,1):
        m.box(s*.412,.877,1.528,.781,.047,.48,GLASS,'AutoGlass',pitch=.138)
        m.tube((s*.774,.881,1.308),(s*.211,.901,1.421),.011,BLACK,'Rubber')
        m.tube((s*.889,.621,1.69),(s*1.156,.771,1.788),.021,ALLOY)
        m.box(s*1.153,.773,1.676,.099,.09,.314,BLACK,'Rubber')
        m.box(s*.815,1.48,.989,.45,1.239,.113,red,'Paint')
        m.box(s*.954,-.664,1.597,.011,2.966,.621,GLASS,'AutoGlass')
        for j in range(7):
            y=.826-.492*j
            m.tube((s*.951,y,1.246),(s*.951,y,1.942),.033,ALLOY,'Metal',8)
        m.box(s*.987,-.665,1.297,.068,3.07,.086,red,'Paint')
        m.box(s*.981,-.663,1.071,.067,3.039,.119,'308b92','Enamel')
        for k in range(3):
            m.tube((s*.977,-2.172,1.438+.127*k),(s*.977,.111,1.438+.127*k),.014,ALLOY)
        m.tube((s*.926,.721,1.214),(s*.926,-2.178,1.214),.038,ALLOY)
        m.tube((s*.766,2.012,.817),(s*.766,2.183,.817),.164,ALLOY,'Metal',18)
        m.tube((s*.766,2.184,.817),(s*.766,2.203,.817),.126,'fff2c2','Lens',18)
        m.box(s*.819,-2.186,.843,.187,.121,.196,'bd2719','Lens')
        m.box(s*.68,-2.171,1.609,.525,.081,.601,GLASS,'AutoGlass')
        m.tube((s*.861,-2.242,.513),(s*.861,-2.242,1.503),.029,ALLOY)
        for j in range(11):
            def arch(k):return (s*.992,-1.43+.511*cos(k*pi/11),.45+.473*sin(k*pi/11))
            m.tube(arch(j),arch(j+1),.047,ALLOY,'Metal')
        m.box(0,2.217*s,.431,1.948,.177,.181,ALLOY,'Metal')
        m.box(0,2.314*s,.451,.419,.024,.134,'ede4ce','Enamel')
    m.box(0,-2.18,1.198,.784,.028,1.39,BLACK,'Rubber')
    m.box(0,-2.271,.299,.951,.311,.091,ALLOY,'Metal')
    m.produce()

def trail():
    m=Mesh('Tamaraw','vehicles')
    amber='e37b32'
    m.box(0,0,.537,.551,1.714,.474,'33383c','Rubber')
    m.box(0,-.12,.792,.487,1.223,.245,amber,'Paint')
    m.box(0,-.235,.943,.462,.887,.153,BLACK,'Rubber',pitch=-.141)
    m.box(0,.683,.922,.58,.463,.272,amber,'Paint',pitch=-.18)
    for s in (-1,1):
        m.box(.421*s,0,.439,.37,.694,.063,BLACK,'Rubber')
        m.tube((0,.298,1.188),(.523*s,.312,1.215),.029,ALLOY)
        m.tube((s*.342,.302,1.21),(s*.539,.295,1.211),.046,BLACK,'Rubber')
        m.tube((s*.115,.618,.752),(s*.128,.298,1.19),.033,ALLOY)
        m.box(.164*s,.935,.867,.251,.076,.126,'f4faed','Lens',roll=.16*s)
        m.box(.354*s,-1.028,.812,.184,.071,.084,'d74222','Lens')
        for a in (-1,1):
            for k in range(2):
                m.tube((s*.144,a*.644,.36+.256*k),(s*.661,a*.769,.38+.037*k),.034,ALLOY)
            for k in range(8):
                def arc(n):
                    angle=.652+1.84*n/8
                    return (.591*s,a*.77+.508*cos(angle),.396+.508*sin(angle))
                m.tube(arc(k),arc(k+1),.041,BLACK,'Rubber',6)
                p,q=arc(k),arc(k+1)
                m.box(.601*s,(p[1]+q[1])/2,(p[2]+q[2])/2+.031,.489,.132,.059,amber,'Paint',pitch=.652+(k+.5)*1.84/8-pi/2)
            m.tube((s*.41,.761*a,.947),(s*.41,1.034*a,.947),.029,BLACK,'Rubber')
            m.tube((-.416,.912*s,.968),(.416,.912*s,.968),.022,BLACK,'Rubber')
    m.produce()

def rides():
    jeepney()
    trail()
    body(0,'Pulse',4.06,1.821,1.463,'64489e',[.838,1.336,.33,1])
    motorbike(Mesh('Comet','vehicles'),'147a70',.33)
