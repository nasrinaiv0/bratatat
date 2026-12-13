"""District mission props modeled at 1 Blender unit = 1 meter."""
from geometry import *
from random import Random

def accident_props():
    rng=Random(7503)
    def part(name): return Mesh(name,'incident')
    # Collapsible solar road lamp
    m=part('beacon')
    for z,h,w,c in ((.19,.36,.86,'374251'),(.47,.31,.55,'d06b23'),(.95,1,.14,'86939a'),(1.33,.46,.28,'192831'),(1.62,.21,.21,'ff9826')):
        m.tube((0,0,z-h/2),(0,0,z+h/2),w/2,c,n=10)
    for i in range(5):m.box(0,-.143,1.16+i*.078,.23,.041,.034,'ffb944')
    m.produce()

    m=part('divider')
    m.box(0,0,.153,3.23,.88,.298,'7c817f')
    m.box(0,0,.37,3.15,.69,.34,'a6a495')
    m.box(0,0,.82,3.06,.383,.68,'b4b0a1')
    for s in (-1,1):
        m.box(0,s*.227,.412,3.15,.219,.492,'aaa79f',pitch=s*.38)
        m.box(0,s*.203,.897,3.04,.045,.465,'4a4a43')
        for i in range(7):m.box(-1.28+i*.426,s*.23,.896,.219,.026,.475,'ffa144',roll=-s*.39)
        for q in (-1,1):m.box(1.421*q,s*.446,.18,.174,.016,.068,'d55a19')
        for x in (-1.12,1.12):
            m.tube((x-.08,0,1.21),(x+.08,0,1.21),.026,'57524a')
            m.tube((x+s*.08,0,1.14),(x+s*.08,0,1.21),.026,'57524a')
    m.produce()

    m=part('crate')
    m.box(0,0,.76,1.52,1.17,1.31,'384a54')
    m.box(0,0,.75,1.48,1.22,.93,'576f74')
    for s in (-1,1):
        for x in (-.58,.58):
            m.box(x,s*.606,.765,.11,.078,1.291,'1a2532')
            m.box(x,s*.65,1.04,.085,.042,.257,'ca8e41')
        m.box(0,s*.614,.73,.566,.029,.42,'1b303e')
        for i in range(3):m.box((i-1)*.131,s*.64,.732,.08,.041,.21,'56e0cc',roll=.31)
        for j in range(6):
            m.box(s*.763,-.413+.16*j,.756,.042,.079,.764,'223847')
    for z in (.145,1.31):
        m.box(0,0,z,1.71,1.324,.243,'293540')
        for s in (-1,1):
            for x in (-.691,.691):m.box(x,.647*s,z,.318,.068,.186,'9e805f')
        for j in range(5):m.box(0,(j-2)*.223,z+.119,1.5,.057,.059,'435158')
    m.produce()

    # Squashed sacks with tied ends and irregular cross sections.
    m=part('bags')
    for i in range(5):
        for j in range(4):
            x=(j-1.5)*.817+(.13 if i%2 else -.13)
            y=rng.uniform(-.09,.09)
            z=.131+i*.207
            color=shade('b39c78',rng.uniform(.68,1.17))
            sections=[]
            for dx,size in ((-.435,.52),(-.298,1),(.31,.97),(.432,.42)):
                section=[(x+dx,y+sin(pi*q/4)*.437*(size*.5+.5),z+cos(pi*q/4)*.147*size) for q in range(8)]
                if sections:
                    old=sections[-1]
                    for q in range(8):m.face([old[q-1],section[q-1],section[q],old[q]],color)
                sections.append(section)
            m.face(sections[0],color);m.face(sections[-1][::-1],color)
    m.produce()

    m=part('wreck')
    m.box(0,0,.47,1.77,4.18,.671,'443836',roll=.046)
    m.box(.01,.04,.82,1.824,3.99,.163,'684038',roll=.046)
    m.box(.1,-.129,1.027,1.48,2.45,.36,'151519')
    for s in (-1,1):
        m.box(.81*s,-.075,1.138,.08,.158,.696,'272627',roll=.082)
        m.box(.82*s,-1.266,1.088,.07,.158,.681,'393131',pitch=-.165)
        m.box(.84*s,1.12,1.137,.09,.136,.787,'403a39',pitch=.352)
        m.box(.46*s,-2.11,.586,.43,.082,.195,'321c19')
        for y in (-1.35,1.31):
            m.tube((.69*s,y,.321),(.962*s,y,.281),.331,'191a1a',n=10)
            m.tube((.954*s,y,.285),(.983*s,y,.285),.15,'565559',n=10)
    m.box(-.035,-.14,1.459,1.72,2.21,.122,'393337',roll=.075)
    m.box(.042,1.64,1.06,1.62,1,.118,'4f3730',pitch=.375)
    for j in range(20):
        m.box(rng.uniform(-1.5,1.5),rng.uniform(-2.89,2.89),.07,.29,.134,.077,'413e3c',rot=rng.random()*3,pitch=rng.random()*.54)
    m.produce()

    m=part('rubble')
    for j in range(21):
        size=rng.uniform(.086,.342)
        m.box(rng.uniform(-.9,.9),rng.uniform(-.56,.56),size*.273,size,size*.54,size*.56,
              rng.choice(['7b6b5d','444447','94897c','b1a194','474348']),rot=rng.random()*3,pitch=rng.random()*.3)
    m.produce()
