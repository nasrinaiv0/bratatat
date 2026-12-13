"""Ninth Grove, a fictional plaza in the visual language of BGC."""
from town import *
from retail import shop
from buildings import block,edge_blocks,shade_fins
from plaza import plaza,parking
from bgc.towers import tower

def grove(t):
    # Tree-lined pedestrian plaza, fountain and abstract public sculpture.
    x,y=-19.6,39.8
    t.pond(x,y,4.85,9.32)
    plaza(t,x,y)
    m=t.mesh('Grove • reflecting garden','plaza',(x,y,.144))
    for s in (-1,1):
        for j in range(8):
            m.slab(s*6.25,-7+j*2,.024,1.93,1.95,'bbbbad' if j%2 else '999a98')
            m.slab(-7+j*2,s*7.45,.028,1.95,1.91,'969483' if j%2 else 'c0bdb1')
        m.box(s*7.51,0,.21,.87,10.78,.41,'d6d5d0')
        t.wall(x+s*7.51,y,.87,10.84,.68)
        for j in range(12):
            m.tube((s*7.51,j*.84-4.6,.38),(s*7.51,j*.84-4.6,.98),.49,t.rng.choice(['4a7137','496438','258253']),'Stone',7,.31)
        m.box(s*7.07,0,.32,.042,9.91,.077,'ffdda1','Light')
        for i in (-1,1):
            m.box(i*7.51,s*5.4,2.4,.18,.17,4.82,'785b49','Metal')
        for j in range(15):m.box(-7.32+j*1.05,s*5.4,4.91,.382,2.09,.24,'8b6f4d')
        m.box(0,s*5.4,4.77,15.39,.13,.22,'746350','Metal')
        m.box(0,s*5.4,4.632,14.97,.11,.072,'ffe9cf','Light')
    for i in range(3):
        for j in range(16):
            def point(k):
                f=k/16
                a=f*5+i*2*pi/3
                return 1.21*cos(a),1.81*sin(a),.394+5.2*f
            m.tube(point(j),point(j+1),.238,'b69c56' if i==1 else '778697',n=8,r2=.217)
            if i==2:
                m.tube(point(j),point(j+1),.246,'91f0f2','Light',5,.052)
    m.produce()
    # Slim directory pylons, lit seat strips and waste containers.
    for k,s in enumerate([-1,1]):
        x1=s*32.82;z1=s*12.56
        m=t.mesh('Plaza • directory','plaza',(x1,z1,.144))
        m.box(0,0,1.47,.93,.3,2.94,'364956','Metal')
        m.box(0,0,2.91,1.06,.34,.097,'a6e7e8','Light')
        for a in (0,pi):
            t.sign('GROVE','09',x1,z1-.16*cos(a),2.37,.842,1.13,a,'196572','abecef')
        for i in range(5):m.box(0,0,.62+i*.19,.63-i*.051,.32,.069,'fccda3','Light')
        m.tube((0,1.21,0),(0,1.21,.91),.424,'3d525c',n=10)
        m.tube((0,1.21,.91),(0,1.21,.98),.447,'b8b5a4',n=10)
        t.wall(x1,z1,.96,.31,3.1);t.wall(x1,z1+1.21,.86,.86,1.1)
        m.produce()

def garage(t):
    # A covered parking entry with a ticket island and restricted lower
    # level. The clearance gate is solid, with parking alongside.
    x,y=-41.7,-42.8
    m=t.mesh('Ridgepark • car park','blocks',(x,y,.144),pi)
    B=m.box
    w,d=18.72,14.89
    for floor in range(5):
        B(0,0,3.22*(floor+1),w,d,.41,'a6a499')
        for q in (-1,1):
            for i in (-1,1):B(q*8.79,i*6.77,3.22*floor+1.62,.73,.83,3.32,'a19f94')
            if floor:
                B(0,q*7.13,3.22*floor+.764,w-.19,.44,1.38,'949792')
                B(0,q*7.36,3.22*floor+1.42,w-.05,.044,.132,'ffcc57','Light')
                B(q*9.11,0,3.22*floor+.761,.43,d-.17,1.38,'8e9190')
                B(q*9.36,0,3.22*floor+1.42,.043,d-.11,.132,'ffce64','Light')
            else:B(q*8.91,0,1.63,.74,d,3.27,'5a6372')
        for i in range(7):B(i*2.84-8.52,.42,3.22*floor+1.62,.5,.69,3.19,'626b70')
    t.wall(x,y,w,d,16.7,3.12)
    t.wall(x,y-2.76,w,9.28,3.16)
    B(0,-7.1,3.14,w,.89,.81,'243953')
    t.sign('RIDGEPARK    P','',x,y+7.565,3.28,8.17,.72,pi,'1d3958','fff4cc')
    B(0,-2.31,1.52,w,.41,3.04,'232a31')
    B(0,-4.4,.742,1.25,5.31,1.46,'3c5662')
    t.wall(x,y+4.4,1.32,5.41,1.63)
    for side in (-1,1):
        t.wall(x+8.9*side,y,.77,d,3.27)
        B(4.62*side,-4.45,.827,7.6,.188,.168,'f5e9d2')
        for k in range(6):B((1.84+1.04*k)*side,-4.56,.827,.61,.058,.178,'c52e34')
        t.wall(x+4.62*side,y+4.45,7.61,.22,1.22)
        B(4.62*side,-6.85,2.31,1.84,.12,.096,'fc5649','Light')
        B(4.62*side,-5.28,2.88,4.48,.26,.18,'ffdfa7','Light')
    B(0,-6.49,1.77,.44,.38,.52,'ffe698','Light')
    m.produce()

def median(t):
    for i in range(4):
        a=i*pi/2
        x,y=turn(0,0,a,0,35.3)
        m=t.mesh('Avenue • landscaped island','streets',(x,y,0),a)
        m.box(0,0,.097,.69,12.71,.211,'c7c0ae')
        m.box(0,0,.207,.52,11.22,.081,'66733e')
        for k in range(13):
            m.tube((0,k*.828-5,.217),(0,k*.828-5,t.rng.uniform(.523,.74)),.321,t.rng.choice(['629042','34774c','315c31']),'Stone',6,.23)
        for s in (-1,1):
            m.tube((0,6*s,.23),(0,6*s,1.13),.092,'df964b',n=6)
            m.tube((0,6*s,1.04),(0,6*s,1.19),.099,'ffffd7','Light',6)
        t.wall(x,y,12.72 if i%2 else .696,.696 if i%2 else 12.72,.75)
        m.produce()

def build():
    t=Town('bgc','BGC • Ninth Grove',60,16,15,'night',
           {'source':'bgc','at':[35,82],'angle':1.881,'label':'Ninth Avenue vicinity'})
    streets(t)
    median(t)
    shop(t,'supply',22.5,18.3,0,True)
    shop(t,'armor',-22.5,18.3,0,True)
    shop(t,'cafe',-22.5,-18.3,pi,True)
    shop(t,'mini',22.5,-18.3,pi,True)
    tower(t,'MIRADOR',42.61,18.8,15.3,14.4,17,0,0,True)
    tower(t,'LIWAYWAY',-42.52,18.8,15.59,14.4,13,0,1,True)
    tower(t,'STELLA',42.42,-18.73,15.06,14.4,15,pi,2)
    tower(t,'MOSAIC',-42.35,-18.6,15.1,14.23,10,pi,3)
    tower(t,'CASCADE',19.9,40.6,19.3,16.7,18,-pi/2,1)
    tower(t,'PALOMA',-41.9,42.7,17.53,19.28,15,pi/2,0)
    tower(t,'PRISMA',19.9,-41.91,20.36,16.72,12,-pi/2,3)
    tower(t,'GALLERY',-19.24,-41.98,20.3,15.69,16,pi/2,2)
    block(t,43.15,44.14,17.42,15,5,0,'tech',True)
    block(t,42.95,-44,18.2,14,6,pi,'food',True)
    shade_fins(t,35.22,36.26,6.36,0,38)
    shade_fins(t,50.43,-36.25,7.5,pi,36)
    parking(t,42.67,31.12,5)
    parking(t,43.09,-31.52,5)
    garage(t)
    grove(t)
    for q in (-1,1):
        for x in (13.76,18.7,28.32,35.44,47.4):
            for s in (-1,1):t.plant(s*x,q*9.32,1 if x!=28.32 else 0,.89+t.rng.random()*.11)
        for z in (-46,-29.4,-17,-12,12,19,32.82,48):
            t.plant(9.28*q,z,1 if abs(z)<28 else 0,.89)
    edge_blocks(t,True)
    t.dump()
