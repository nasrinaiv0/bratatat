"""Street-level construction modules. Dimensions in metres.
All pieces sit on a supporting wall or project above head clearance.
"""
from geometry import *
from random import Random

def corner_unit(t,entry,inside,kind,bg,fg,number):
    B=entry.box
    I=inside.box
    city=t.city=='bgc'
    rng=Random(301+number)
    dark='283138'
    frame='544d40' if city else '423f3c'
    bronze='b5976d' if city else '865335'
    stone='c5bca9' if city else 'dfcaa5'
    for s in (-1,1):
        # Return the facade around the corner. The outer and inner elevations
        # have solid party walls at the stockroom, clerestory at the shelves.
        B(s*8.87,4.95,2.15,.26,2.1,4.3,stone)
        B(s*8.87,-1.05,.32,.26,9.9,.64,dark)
        B(s*8.87,-1.05,3.695,.26,9.9,1.21,stone)
        B(s*8.85,-1.05,1.87,.034,9.9,2.46,'7794a0','Showroom')
        B(s*8.97,-1.05,.68,.21,9.91,.087,bronze,'Metal')
        B(s*8.96,-1.05,2.56,.093,9.93,.099,frame,'Metal')
        B(s*9.05,-.9,4.26,.41,10.49,.11,dark,'Metal')
        for j in range(7):
            y=-5.93+j*1.63
            B(s*8.94,y,1.87,.27,.081,2.49,frame,'Metal')
            B(s*9.082,y,1.87,.024,.036,2.49,bronze,'Metal')
            if j%3==0:B(s*8.98,y,1.58,.325,.24,3.1,stone)
        B(s*9.08,-1.07,3.61,.21,10.12,.87,bg,'Enamel')
        B(s*9.31,-1.09,3.105,1.05,10.34,.104,dark,'Metal')
        B(s*9.82,-1.09,3.052,.065,10.21,.093,fg,'Light')
        for j in range(10):
            y=-5.61+j*1.013
            B(s*9.29,y,3.035,1.03,.056,.156,frame,'Metal')
            if not j%3:B(s*9.38,y+.32,3.04,.18,.185,.036,'f7d898','Light')
        for k in range(8):
            B(s*9.02,4.15+k*.241,2.12,.19,.06,3.87,bronze,'Metal')
        B(s*9.18,4.93,1.2,.31,1.38,1.92,dark,'Metal')
        for k in range(9):B(s*9.36,4.93,.57+k*.161,.105,1.29,.077,'939594','Metal',roll=s*.18)
        B(s*9,5.93,2.13,.15,.15,4.24,frame,'Metal')
        # Shop number blade, lighting and rods tied back to canopy.
        B(s*9.64,-5.72,3.99,1.28,.106,1.24,dark,'Metal')
        B(s*9.65,-5.72,3.99,1.19,.134,1.15,bg,'Enamel')
        for line in (-1,1):
            B(s*9.62+line*.184,-5.72,4.012,.142,.166,.679,fg,'Light',roll=.38)
        for q in range(9):
            B(s*(1.86+q*.77),-7.01,2.842,.068,2.11,.124,bronze,'Metal')
        for q in (2.78,6.52):
            B(s*q,-7.26,2.833,.44,.44,.047,'fff0cd','Light')
            entry.tube((s*q,-6.24,4.28),(s*q,-7.94,3.106),.021,dark,n=6)
        for k in range(7):
            B(s*(5.52+k*.45),-6.381,3.64,.101,.18,1.024,bronze,'Metal',rot=.12)
        # Individual window display pedestals. Behind glass, inside the sill.
        for j in range(3):
            x=s*(2.72+j*1.93)
            I(x,-5.625,.514,1.21,.416,.873,frame)
            I(x,-5.625,.951,1.3,.42,.066,bronze,'Metal')
            for k in range(3):
                I(x+.325*(k-1),-5.632,1.239,.278,.282,.49,rng.choice([bg,stone,bronze,dark]),'Enamel')
                I(x+.325*(k-1),-5.783,1.315,.186,.026,.061,fg,'Light')
    # Structural steel lintel, roof fascia and paired storefront downlights.
    B(0,-6.328,4.34,18.34,.62,.151,dark,'Metal')
    B(0,-6.48,4.417,18.41,.33,.047,bronze,'Metal')
    B(0,-6.318,3.104,18.34,.31,.101,frame,'Metal')
    for j in range(7):I(-7.51+j*2.5,-4.89,3.83,.144,1.92,.12,'ffe2b1','Light')

def ribbon(t,detail,w,d,h,level,stories,body,trim,urban):
    """Solar fins, window surrounds and support systems on side elevations."""
    B=detail.box
    rng=Random(int(w*401+d*101+h*13))
    for sign in (-1,1):
        n=max(3,int(d/2.4))
        for i in range(1,stories):
            z=4.1+(i-.5)*level
            B(sign*(w*.5+.243),0,z+level*.33,.745,d*.87,.145,shade(body,1.04))
            B(sign*(w*.5+.17),0,z-level*.321,.46,d*.81,.141,trim)
            B(sign*(w*.5+.116),0,z+.58,.147,d*.77,.067,'222c35','Metal')
            for j in range(n+1):
                a=d*.77*(j/n-.5)
                B(sign*(w*.5+.221),a,z,.382,.101,level*.651,trim,'Metal')
                if j<n and not urban and (i+j)%4==1:
                    u=a+d*.32/n
                    B(sign*(w*.5+.37),u,z-level*.343,.664,1.13,.65,'dedad3')
                    B(sign*(w*.5+.723),u,z-level*.343,.052,.95,.47,'384548','Metal')
                    for k in range(5):
                        B(sign*(w*.5+.767),u,z-level*.343+(k-2)*.089,.06,.87,.023,'a3acaf','Metal')
            if not urban and i%2==0:
                # Overhanging private terrace at the street end.
                y=-d*.19
                B(sign*(w*.5+.56),y,z-level*.387,1.24,d*.48,.147,body)
                B(sign*(w*.5+1.14),y,z-.22,.077,d*.48,.084,trim,'Metal')
                for j in range(9):B(sign*(w*.5+1.14),y+(j/8-.5)*d*.48,z-.71,.04,.053,1.02,trim,'Metal')
                for j in range(3):
                    y1=y+j*.402
                    B(sign*(w*.5+.8),y1,z-.972,.36,.36,.46,'874f3d')
                    detail.tube((sign*(w*.5+.83),y1,z-.81),(sign*(w*.5+.91),y1,z-.36),.27,rng.choice(['55764a','405633','719643']),'Stone',6,.21)
        # Closed ground-floor service doors, drainpipes, inset ventilation.
        B(sign*(w*.5+.041),0,.43,.18,d,.57,shade(body,.49))
        for j in range(3):
            y=(j-1)*d*.23
            B(sign*(w*.5+.065),y,2.17,.17,d*.196,2.48,'25323c','Metal')
            for k in range(7):
                B(sign*(w*.5+.163),y,1.32+.282*k,.213,d*.189,.21,shade(body,.83),roll=sign*.34)
        B(sign*(w*.5+.32),d*.407,h*.5,.111,.111,h,'63635f','Metal')
        for k in range(stories):
            B(sign*(w*.5+.28),d*.407,k*level+1.27,.316,.249,.117,trim,'Metal')

def setback(detail,width,depth,level,base,top,ox,oy,style):
    """Break up office slabs with louvred mechanical floors, terraces and planters."""
    B=detail.box
    bronze=['556675','ba9466','4d506b','7a9695'][style]
    for i in range(base+2,top,5):
        z=6.26+i*level
        for sign in (-1,1):
            y=oy+sign*(depth*.5+.63)
            B(ox,y,z, width-2.51,1.35,.173,bronze,'Metal')
            B(ox,y+sign*.611,z+.45,width-2.73,.19,.76,'39515a','Glass')
            B(ox,y+sign*.61,z+.88,width-2.69,.19,.082,'afafa4','Metal')
            for k in range(8):
                x=ox+(k/7-.5)*(width-2.77)
                B(x,y+sign*.604,z+.49,.054,.162,.97,bronze,'Metal')
            for j in range(4):
                B(ox+sign*(width*.5+.22),oy,z+.13+j*.187,.53,depth-2.58,.098,bronze,'Metal',roll=.25)
            # Low clipped hedges on maintenance terraces.
            for k in range(3):
                a=ox+(k-1)*(width*.224)
                B(a,y,z+.32,width*.19,.63,.54,'62645f')
                B(a,y,z+.789,width*.185,.59,.422,'48714c')

