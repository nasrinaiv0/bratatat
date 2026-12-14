"""Ninth Grove. Chamfered office towers with accessible double-height lobbies."""
from town import *
from architecture import setback

def ring(m,xy,w,d,z,b,h,tint,material='Glass',cap=False):
    x,y=xy
    a=w/2;c=d/2
    pts=[(-a+b,-c),(a-b,-c),(a,-c+b),(a,c-b),(a-b,c),(-a+b,c),(-a,c-b),(-a,-c+b)]
    bot=[(x+u,y+v,z) for u,v in pts]
    top=[(x+u,y+v,z+h) for u,v in pts]
    for i in range(8):m.face([bot[i-1],bot[i],top[i],top[i-1]],shade(tint,1 if i%2 else .89),material)
    if cap:
        m.face(top,'78858c','Stone')
        m.face(bot[::-1],'65666a','Stone')

def tower(t,name,x,y,w,d,n,rot,style=0,lobby=False):
    # Closed upper floors, inset mechanical floors, offset rooftop crowns.
    m=t.mesh(name+' • architecture','blocks',(x,y,.144),rot)
    detail=t.mesh(name+' • mullions','facade',(x,y,.144),rot)
    interior=t.mesh(name+' • reception','interiors',(x,y,.144),rot) if lobby else None
    B,N=m.box,detail.box
    glass,fin,trim,neon=[
      ('3c687f','4f6171','c5c7c2','86e6ff'),
      ('285862','987a56','c4b097','ffe1a1'),
      ('394461','454e61','d5d6db','bbb3ff'),
      ('456e77','7a8389','eff4ef','b4ffea')
    ][style%4]
    def here(a,b):return turn(x,y,rot,a,b)
    def wall(a,b,u,v,hi,lo=0):
        if abs(sin(rot))>.5:u,v=v,u
        t.wall(*here(a,b),u,v,hi,lo)
    def sign(label,tag,a,b,z,width,h):
        t.sign(label,tag,*here(a,b),z+.144,width,h,rot,'1b3045',neon)
    podium=6.26
    level=3.51+.18*(style%3)
    H=podium+n*level
    a=w/2;b=d/2
    if lobby:
        I=interior.box
        B(0,0,podium-.17,w,d,.38,trim)
        wall(0,0,w,d,H+.2,podium-.31)
        for k in (-1,1):
            B(k*(a-.17),0,podium/2,.34,d,podium,fin)
            wall(k*(a-.17),0,.34,d,podium)
            B(k*(a*.5+.86),-b+.13,2.47,a-1.64,.2,4.88,glass,'Showroom')
            wall(k*(a*.5+.86),-b+.13,a-1.64,.2,5.8)
            for q in range(4):
                B(k*(1.68+q*(a-1.7)/3),-b+.04,2.52,.103,.15,5.04,trim,'Metal')
            for q in (-b+.84,b-.88):
                I(k*(a-1.38),q,2.97,.41,.5,5.94,trim)
                wall(k*(a-1.38),q,.41,.5,5.96)
            # Stone benches, recessed lift doors and brass call indicators.
            I(k*(a-1.54),.4,.411,.99,4.15,.653,'887654')
            I(k*(a-1.54),.4,.757,1.05,4.18,.09,'d0cabf')
            wall(k*(a-1.54),.4,1.1,4.18,1.04)
            I(k*3.21,b-.39,1.72,2.54,.16,3.45,fin,'Metal')
            I(k*3.21,b-.51,1.55,2.18,.13,3.08,'737e84','Metal')
            I(k*3.21,b-.61,1.54,.043,.08,3.07,'242f36')
            I(k*3.21,b-.6,3.31,.49,.081,.118,neon,'Light')
            for q in range(5):
                I(k*(a-.39),-3.6+q*1.74,3.7,.13,.71,4.12,fin,'Metal')
        B(0,b-.13,3.11,w,.27,6.21,trim)
        wall(0,b-.34,w,.71,podium)
        I(0,1.76,.619,4.78,1.15,1.24,fin)
        I(0,1.76,1.272,4.97,1.27,.114,'f3f0e5')
        I(0,1.13,.94,4.56,.061,.068,neon,'Light')
        wall(0,1.76,5,1.28,1.56)
        I(0,b-.55,2.17,3.3,.26,3.7,'1b3045')
        sign(name,'WELCOME',0,b-.71,2.52,3.11,1.36)
        for q in (-4,-2,0,2,4):
            I(q,0,.046,.018,d,.008,'747c83')
            I(0,q,.046,w,.017,.009,'747c83')
            I(q,0,5.79,.121,d*.82,.088,neon,'Light')
        I(0,0,.019,w-.34,d-.33,.043,'c9c7bf')
        t.data.setdefault('lobbies',[]).append(dict(name=name,at=[x,y],size=[w,d],entry=here(0,-b-1.5),angle=rot))
    else:
        B(0,0,3.01,w,d,6.13,glass,'Glass')
        wall(0,0,w,d,H+.2)
        for q in range(7):B(-a+.31+q*(w-.62)/6,-b-.073,2.69,.128,.17,5.38,trim,'Metal')
    for s in (-1,1):
        B(s*(a-.38),-b-.23,2.72,.7,.91,5.44,trim)
        B(s*(a-.27),-b-.72,2.9,.081,.052,3.71,neon,'Light')
    B(0,-b-.1,5.52,w+.16,.41,1.34,'1b3045')
    sign(name,'GRAND LOBBY' if lobby else 'OFFICES',0,-b-.324,5.53,w*.65,1.18)
    B(0,-b-1.12,4.46,w+.7,2.54,.216,trim,'Metal')
    B(0,-b-2.38,4.37,w+.72,.092,.106,neon,'Light')
    for k in range(9):
        N((k*.116-.46)*w,-b-.98,4.22,.163,2.37,.28,fin,'Metal')
    for signum in (-1,1):
        B(signum*a,.91,3,.26,d*.73,5.79,glass,'Glass')
        N(signum*(a+.21),.91,2.37,.15,d*.73,.093,neon,'Light')
    # Separate glazing and fins let the runtime drop far mullions.
    tiers=[(0,int(n*.66)),(int(n*.66),n)] if n>10 else [(0,n)]
    for section,(start,stop) in enumerate(tiers):
        width=w-2.33*section;depth=d-2.11*section
        rz=podium+start*level
        thickness=(stop-start)*level
        ox,oy=section*.68,section*.41
        ring(m,(ox,oy),width,depth,rz,1.24,thickness,glass,material='Curtain',cap=True)
        setback(detail,width,depth,level,start,stop,ox,oy,style)
        for i in range(start,stop):
            z=podium+i*level
            accent=i in (start,stop-1) or (i+style)%6==0
            r=.63 if accent else .164
            ring(m,(ox,oy),width+r,depth+r,z,1.24,.34 if accent else .173,trim if accent else fin,'Metal')
            if i==stop-1 or i==start:
                ring(m,(ox,oy),width+.682,depth+.682,z+.31,1.21,.093,neon,'Neon')
        for s in (-1,1):
            B(ox+s*(width/2-1.21),oy-depth/2-.064,rz+thickness*.5,.411,.52,thickness,trim)
            B(ox+s*(width/2-1.194),oy-depth/2-.344,rz+thickness*.5,.092,.08,thickness-.22,neon,'Light')
            B(ox+width*.5+.05,oy+s*(depth/2-1.22),rz+thickness*.5,.383,.39,thickness,trim)
        for axis in (0,1):
            span=width if not axis else depth
            bays=round((span-2.6)/1.78)
            sep=(span-2.63)/bays
            for side in (-1,1):
                def panel(u,z,pw,pd,ph,tint,mat='Metal',offset=.11):
                    if not axis:N(ox+u,oy+side*(depth/2+offset),z,pw,pd,ph,tint,mat)
                    else:N(ox+side*(width/2+offset),oy+u,z,pd,pw,ph,tint,mat)
                for k in range(bays+1):
                    q=(k-bays*.5)*sep
                    panel(q,rz+thickness*.5,.077,.21,thickness,fin)
                for k in range(start,stop):
                    for j in range(bays):
                        if t.rng.random()>.154:continue
                        q=(j+.5-bays*.5)*sep
                        tone=t.rng.choice(['ffdda4','d1dfee','fdb88a','92c6db'])
                        panel(q,podium+(k+.79)*level,sep-.42,.033,.077,tone,'Window',.031)
    B(.6,.53,H+.86,w*.647,d*.54,2.04,fin)
    B(.6,.53,H+1.95,w*.66,d*.55,.18,neon,'Neon')
    for u in (-1,0,1):N(u*w*.206,-d*.071,H+2.32,1.71,1.39,.72,trim)
    B(w*.25,1.76,H+3.44,.108,.14,4.77,fin,'Metal')
    B(w*.25,1.76,H+5.91,.186,.18,.21,'ff5432','Light')
    m.produce();detail.produce()
    if interior:interior.produce()
