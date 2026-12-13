from town import *
from architecture import corner_unit

# Original brand names and accent colors are part of the fictional arenas.
brands={
 'supply':('ARC VOLT','PULSE SUPPLY','134478','69ffef'),
 'armor':('HARAYA','ARMOR LAB','603bb0','fffddf'),
 'cafe':('KAPE NATIN','LOCAL ROAST','77372a','ffdf96'),
 'mini':('SARI EXPRESS','DAILY MART','167562','ffe444'),
 'pharmacy':('AGOS','PHARMACY','02796e','efffff'),
 'garage':('KILOMETRO','MOTOR WORKS','273648','ffac49'),
 'food':('HAPAG','KITCHEN','ae3525','ffedb9'),
 'tech':('LIKHA','ELECTRONICS','134444','64fbe5'),
 'repair':('AYOS','SERVICE CENTRE','2c3553','fdeae1'),
 'hardware':('TIBAY','HARDWARE','b04d26','ffe26b'),
 'lobby':('NINTH GROVE','LOBBY','3d505e','edce99'),
 'depot':('VOLT POST','DISTRIBUTION','2d3854','a1ff7d')
}
def shop(t,kind,x,y,angle=0,roof=False):
    name,tag,bg,fg=brands[kind]
    city=t.city
    W,D=18,12
    num=len(t.data['shops'])
    entry=t.mesh('Unit %02d exterior'%num,'shops',(x,y,.144),angle)
    inside=t.mesh('Unit %02d interior'%num,'interiors',(x,y,.144),angle)
    B=entry.box
    I=inside.box
    shadow='293340'
    wall='ebdfc9' if city=='davao' else 'dededc'
    trim='3f434d' if city=='davao' else '546777'
    def local(dx,dy):return turn(x,y,angle,dx,dy)
    def collider(dx,dy,w,d,high=4.55,low=0):
        if abs(sin(angle))>.5:w,d=d,w
        t.wall(*local(dx,dy),w,d,high,low)
    def placard(label,detail,dx,dy,h,w,l,color=bg,letter=fg):
        t.sign(label,detail,*local(dx,dy),h+.144,w,l,angle,color,letter)
    corner_unit(t,entry,inside,kind,bg,fg,num)
    for s in (-1,1):
        collider(s*8.87,0,.26,D)
        B(s*5.21,-5.94,1.6,7.54,.13,3.2,'456e7f','Showroom')
        B(s*5.21,-5.94,.29,7.6,.31,.58,trim)
        collider(s*5.21,-5.94,7.54,.235)
        for j in range(5):
            B(s*(1.51+1.82*j),-6,1.63,.108,.255,3.26,trim,'Metal')
        B(s*5.12,-6.045,2.46,7.19,.057,.113,trim)
        B(s*8.52,-6.02,2.02,.47,.46,4.04,wall)
        for i in (.46,2.03):B(s*5.2,-6.075,i,7.54,.017,.048,fg,'Light')
        # Recessed glass tracks with a clear entrance.
        B(s*1.92,-5.74,1.44,.84,.072,2.8,'5d8193','Showroom')
        B(s*1.63,-5.84,1.21,.061,.108,.6,'bcb7a3','Metal')
    B(0,-6,3,18,.45,.23,trim)
    B(0,5.89,2.15,18,.22,4.3,wall)
    collider(0,5.89,18,.22)
    B(0,0,.022,17.88,11.96,.044,'b8b4a4')
    B(0,0,4.22,18.28,12.32,.26,'9f9a8b')
    collider(0,0,18.28,12.32,4.5,4.21)
    # Fascia, canopy, striped cloth and individually lit sign boxes.
    B(0,-6.11,3.64,18,.48,1.31,bg,'Enamel')
    B(0,-6.37,3.68,9.65,.1,1.05,bg)
    placard(name,tag,0,-6.44,3.67,9.45,1.05)
    B(0,-6.97,2.96,18.12,2.46,.14,trim,'Metal')
    B(0,-8.12,2.885,17.95,.106,.19,fg,'Light')
    for s in (-1,1):
        B(7.7*s,-7,2.83,.09,1.91,.055,'ffdfab','Light')
        B(7.7*s,-7.91,1.43,.12,.12,2.86,trim,'Metal')
        collider(s*7.7,-7.91,.16,.16,3.1)
        B(s*7.41,-6.37,3.68,1.44,.08,.079,fg,'Light')
    if city=='davao':
        for i in range(18):
            B(-8.5+i,-7.24,3.11,.99,2.15,.054,wall if i%2 else bg,pitch=.113)
    else:
        for j in range(28):B(-8.55+j*.635,-7.26,3.12,.17,2.1,.175,trim,'Metal')
    for q in (-1,1):
        B(q*8.91,0,4.55,.157,12,.53,trim)
        collider(q*8.91,0,.19,12,5.1,4.5)
    B(0,-6,4.53,18,.17,.49,trim)
    collider(0,-6,18,.17,5,4.5)
    for q in (-7,-5,-3,-1,1,3,5,7):
        I(q,0,.047,.013,11.91,.006,'7f7b71')
    for q in (-5,-3,-1,1,3,5):I(0,q,.047,17.68,.013,.006,'7f7b71')
    for q in (-6,0,6):
        for l in (-3.8,0,3.8):
            I(q,l,4.012,2.75,.46,.105,trim)
            I(q,l,3.942,2.52,.37,.036,'ffe6c0','Light')
    # Shelves, stock, payment pad, soft accent lights.
    for q in (-1,1):
        I(q*8.07,.06,1.47,.33,8.17,2.94,trim)
        collider(q*8.09,0,1.1,8.2,3.1)
        for k in range(4):
            I(q*7.85,0,.46+.66*k,.62,7.98,.065,'e8e0ce')
            for j in range(6):
                h=t.rng.uniform(.21,.55)
                I(q*7.83,-3.49+1.32*j,.5+.66*k+h/2,.39,t.rng.uniform(.62,1.14),h,
                  t.rng.choice([fg,'eda230','83405b',bg,'d9d5c3','6d9fa0']))
    I(3.96,1.41,.634,5.65,1.21,1.16,bg)
    I(3.96,1.41,1.22,5.84,1.41,.15,wall)
    I(3.96,.794,.9,5.45,.066,.07,fg,'Light')
    collider(3.96,1.41,5.73,1.36,1.44)
    I(2.18,1.19,1.54,.28,.39,.68,trim,'Metal')
    I(2.18,1.07,1.93,1.29,.16,.85,shadow)
    I(2.18,.959,1.93,1.13,.06,.69,fg,'Light')
    placard('VOLT','',2.18,.90,1.93,1.02,.6,'114150','98ffef')
    for j in range(4):
        I(2.35+j*1.43,5.27,1.35,1.33,.76,2.71,trim)
        I(2.35+j*1.43,4.88,1.36,1.15,.058,2.51,srgb(bg))
        I(2.02+j*1.43,4.819,1.41,.099,.04,.38,fg,'Metal')
    collider(4.4,5.25,5.9,.94,3)
    if kind in ('supply','armor','depot','tech','garage'):
        I(-3.87,5.54,1.73,7.06,.4,3.14,shadow)
        for j in range(3):
            I(-3.87,5.25,.53+1.09*j,6.85,.17,.079,fg,'Light')
        for k in range(2):
            for j in range(2):
                q=-5.65+3.25*j
                h=1.09+k*1.07
                if kind=='supply':
                    # Holographic in-game models mount in these four slots.
                    I(q,5.22,h,2.87,.11,.79,'163848','Glass')
                elif kind=='armor':
                    I(q,5.11,h,1.41,.39,.62,srgb(bg),'Enamel')
                    I(q,4.88,h,.78,.13,.53,'dce0e4')
                    I(q,4.77,h,.28,.1,.27,fg,'Light',roll=.785)
                else:
                    I(q,5.21,h,2.63,.15,.81,'283d60','Glass')
                    I(q,5.09,h,2.47,.08,.66,'6d86cc','Light')
        collider(-3.87,5.28,7,.74,3.4)
    elif kind in ('cafe','food','lobby'):
        for q in (-3.6,-.1,3.4):
            I(-4.09,q,.47,.21,.21,.91,trim)
            I(-4.09,q,.95,1.39,1.18,.095,'a96e4e')
            for s in (-1,1):
                I(-4.09+s*1.12,q,.32,.59,.68,.64,bg)
                I(-4.09+s*1.34,q,.82,.1,.66,.59,trim)
            collider(-4.09,q,3.05,1.18,1.17)
    else:
        for q in (-5,-2.6):
            I(q,.42,.76,.91,5.57,1.44,wall)
            for j in range(7):I(q,-1.9+j*.74,1.62,.63,.46,.22,bg if j%3 else fg)
            collider(q,.42,.95,5.6,1.9)
    # HVAC and service access. Roof exit aligns with the last step.
    for j in range(3):
        q=5.2+j*1.12
        B(q,-3.91,4.87,.99,1.3,1.04,'b1b7b9')
        B(q,-4.58,4.91,.72,.06,.68,'354453')
        B(q,-4.64,4.91,.21,.06,.21,'71818b')
        for k in range(5):B(q,-4.67,4.64+k*.12,.69,.027,.021,'b6c6c6')
    collider(6.36,-3.91,3.38,1.36,5.63,4.5)
    if roof:
        for i in range(22):
            h=(i+1)*4.35/22
            B(-5.9+(i+.5)*.44,7.42,h*.5,.442,2.36,h,'afa99b')
        B(4.92,7.42,4.21,2.32,2.61,.28,'cfcbc4')
        B(4.92,7.42,2.08,2.,2.46,4.16,'8c8882')
        entry.tube((-5.91,8.57,.94),(3.85,8.57,5.33),.049,trim)
        for i in range(6):
            q=-5.8+i*1.88
            B(q,8.58,((q+5.9)/9.68)*4.35+.43,.074,.074,1.03,trim)
        collider(-1.08,8.6,9.91,.09,5.51)
        px,py=local(-5.9,7.4)
        t.data['stairs'].append([px,py,round(angle,6),9.68,2.35,4.5])
        t.data['decks'].append([*local(4.91,7.24),2.38,2.83,4.5])
        t.data['decks'].append([x,y,18,12.29,4.5])
    else:
        B(0,5.94,4.57,18,.15,.48,trim)
    t.data['shops'].append({'id':num,'type':kind,'name':name,'at':[x,y],'angle':round(angle,6),
       'entry':list(local(0,-7.25)),'terminal':list(local(2.18,.8)),'accent':'#'+fg,'roof':roof})
    entry.produce()
    inside.produce()
