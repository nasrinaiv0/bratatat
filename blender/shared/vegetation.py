"""Canopy geometry for the two street districts. No camera-facing billboards."""
from geometry import *
import random

def palm(simple=False):
    rng=random.Random(61)
    m=Mesh('PalmLow' if simple else 'Palm','plants')
    parts=4 if simple else 14
    def pole(i):
        f=i/parts
        return (.51*f*f+.11*f,.118*f,5.76*f)
    for j in range(parts):
        m.tube(pole(j),pole(j+1),.181-.046*j/parts,shade('977458',.87+rng.random()*.19),'Stone',
               5 if simple else 8,.169-.053*j/parts)
    for j in range(8 if simple else 15):
        a=2.4*j
        length=2.21+rng.random()*.96
        width=.27+rng.random()*.17
        up=(j%5)*.385-1.05
        c=rng.choice(['336743','458041','54853d','466f35','89a745','6d934c','376332'])
        def pt(t,d,rise=0):
            r=t*length
            return (.62+cos(a)*r+sin(a)*d,.118+sin(a)*r-cos(a)*d,5.76+sin(t*pi)*.91+up*t+rise)
        if simple:
            for k in range(4):
                f=k/4
                for s in (-1,1):
                    q=s*width*sin(pi*(k+.6)/4)**.6
                    m.face([pt(f,0),pt(f+.14,q,-.185),pt(f+.242,q*.78,-.185),pt(f+.25,0)],c,'Leaves')
        else:
            # Arching central ribs and individual asymmetrical pinnae.
            for k in range(4):
                a0=k/4;a1=(k+1)/4
                m.face([pt(a0,-.056),pt(a0,.056),pt(a1,.049),pt(a1,-.049)],'799247','Leaves')
            for k in range(15):
                f=.02+k*.0635
                w=width*1.09*sin((f+.02)*pi)**.44
                for s in (-1,1):
                    d=w*s*(.83+rng.random()*.29)
                    m.face([pt(f,0),pt(f+.075,d*.85,-.112),pt(min(1,f+.164),d,-.285+rng.random()*.079),pt(f+.065,0)],
                           shade(c,.82+rng.random()*.34),'Leaves')
            m.tube(pt(0,0),pt(.23,0),.037,'6d793b','Stone',4,.017)
    m.produce()

def shade_tree(simple=False):
    rng=random.Random(7268)
    m=Mesh('RainTreeLow' if simple else 'RainTree','plants')
    m.tube((0,0,0),(.062,.11,2.38),.21,'715641','Stone',7,.135)
    branch_count=6 if simple else 9
    for i in range(branch_count):
        a=i*2.4
        radius=rng.uniform(.68,1.84)
        height=4.94-radius*.57+rng.uniform(-.26,.34)
        joint=Vector((cos(a)*radius*.46,sin(a)*radius*.46,2.88+i*.019))
        p=Vector((cos(a)*radius,sin(a)*radius,height))
        m.tube((.064,.05,1.71+i*.062),joint,.092,'664836','Stone',5,.067)
        m.tube(joint,p,.07,'685240','Stone',5,.029)
        c=rng.choice(['2b7139','688f36','3e753e','4f7d43','699a46'])
        # A small irregular core keeps the canopy opaque from below.
        def leaf(t,h):
            r=sin(h*pi)*(.91 if not simple else 1.21)
            k=rng.uniform(.74,1.21)
            return tuple(p+Vector((cos(t)*r*k,sin(t)*r*k,(h-.52)*1.36+rng.uniform(-.1,.119))))
        n=5 if simple else 7
        rings=[[leaf(j*pi*2/n,k/3) for j in range(n)] for k in range(4)]
        for j in range(n):
            for k in range(3):
                one,two=rings[k:k+2]
                vs=[one[j-1],one[j],two[j],two[j-1]]
                if k==0:vs.pop(0)
                if k==2:vs.pop()
                m.face(vs,shade(c,.57+.151*k+rng.random()*.149),'Leaves')
        # Layer elliptical sprays around the branches with lighter sunlit tips.
        for j in range(3 if simple else 9):
            dist=rng.uniform(.5,1.14)
            angle=a+j*2.4
            focus=p+Vector((cos(angle)*dist,sin(angle)*dist,rng.uniform(-.28,.75)))
            if j%3==0 and not simple:m.tube(p,focus,.04,'634832','Stone',4,.018)
            tint=shade(c,.8+(focus.z-height)*.46+rng.random()*.29)
            for k in range(3 if simple else 7):
                yaw=angle+2.4*k
                v=Vector((cos(yaw),sin(yaw),rng.uniform(-.75,.58)))
                side=Vector((-v.y,v.x,.14))
                size=rng.uniform(.416,.65) if not simple else .72
                tip=focus+v*size
                fold=Vector((0,0,.072))
                center=.5*(tip+focus)+fold
                m.face([focus,center-side*size*.43,tip,center+side*size*.44],
                       shade(tint,rng.uniform(.83,1.19)),'Leaves')
    m.produce()
