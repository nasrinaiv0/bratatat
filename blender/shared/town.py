from geometry import *
from pavement import Carriageway
import math, json, random

class Town:
    def __init__(self,city,title,spacing,xwidth,zwidth,theme,reference):
        self.city=city
        self.span=spacing
        self.half=[xwidth/2,zwidth/2]
        self.rng=random.Random(101 if city=='davao' else 930)
        self.data={'name':title,'id':city,'span':spacing,'widths':[xwidth,zwidth],
                   'weather':theme,'reference':reference,'shops':[],'walls':[],
                   'stairs':[],'decks':[],'signs':[],'poles':[],'trees':[],
                   'docks':[],'cover':[],'water':[],'objects':[],'routes':[]}
        self.groups=set()
    def mesh(self,name,layer,at=(0,0,0),angle=0):
        self.groups.add(layer)
        return Mesh(name,layer,at,angle)
    def wall(self,x,y,w,d,high,low=0):
        self.data['walls'].append([round(i,3) for i in (x,y,w,d,low,high)])
    def sign(self,text,sub,x,y,z,w,h,yaw,color='0da89c',fg='ffffff'):
        self.data['signs'].append([text,sub,round(x,3),round(y,3),round(z,3),w,h,round(yaw,6),color,fg])
        # The Blender master remains readable without running the JS canvas atlas.
        curve=bpy.data.curves.new('Lettering','FONT')
        curve.body=text
        curve.size=min(h*.74,w*1.37/max(len(text),1))
        curve.align_x='CENTER';curve.align_y='CENTER';curve.extrude=.006
        label=bpy.data.objects.new(text,curve)
        label.location=(x,y,z)
        label.rotation_euler=(pi/2,0,yaw)
        collection('Lettering').objects.link(label)
    def lamps(self,x,y,a):
        self.data['poles'].append([round(x,3),round(y,3),round(a,5)])
        self.wall(x,y,.23,.23,7.2)
    def plant(self,x,y,style=0,size=1.0):
        self.data['trees'].append([round(x,3),round(y,3),style,round(size,3)])
        self.wall(x,y,.37*size,.37*size,3.2*size)
    def pond(self,x,y,w,d):
        m=self.mesh('Rain garden','plaza',(x,y,0))
        m.box(0,0,.21,w+.86,d+.86,.45,'bbb5aa')
        m.box(0,0,.441,w,d,.035,'49abaf','Water')
        for s in (-1,1):
            m.box(0,s*(d*.5+.2),.462,w+.82,.41,.14,'f2e6d2')
            m.box(s*(w*.5+.2),0,.462,.41,d,.14,'f2e6d2')
        self.wall(x,y,w+.8,d+.8,.54)
        self.data['water'].append([x,y,w,d])
        m.produce()
    def dump(self):
        from dressing import bake_ao,fixtures,collision
        from streetlife import streetlife
        streetlife(self)
        bake_ao(self)
        path=ROOT/'src/world'/(self.city+'.json')
        path.write_text(json.dumps(self.data,ensure_ascii=False,separators=(',',':'))+'\n')
        for layer in sorted(self.groups):
            export(PUBLISH/self.city,layer)
        collision(self)
        fixtures(self)
        from glazing import curtain_glass
        curtain_glass()
        save_master(SOURCE/self.city,self.city+'_master.blend',at=(1,-22,2.12),target=(-2,0,4))

def turn(x,y,a,dx,dy):
    return (x+dx*cos(a)-dy*sin(a),y+dx*sin(a)+dy*cos(a))

def perimeter(width):
    return [-width,0,width]

def streets(t):
    S=t.span
    w,h=t.half
    road=t.mesh('Junction grid','streets')
    road.box(0,0,-.465,264,264,.81,'676564')
    for axis in range(2):
        for i,centre in enumerate(perimeter(S)):
            half=(w,h)[axis] if not centre else 3.75
            r=t.mesh('Main carriageway' if centre==0 else 'Access road','streets',
                (0,centre,0) if axis else (centre,0,0),pi*.5 if axis else 0)
            roadbed=Carriageway(r,half,'51545a' if t.city=='bgc' else '595858',axis,S,w)
            band=roadbed.band
            for side in (-1,1):
                for offset in (-S,0,S):
                    across=3.75 if offset else (h,w)[axis]
                    start=offset+side*(across+4.95)
                    n=int((half*2-.86)/.86)
                    for k in range(n):
                        band((k-(n-1)/2)*.86,offset+side*(across+2.14),.448,2.42,'d5d4c9')
                    band(-side*(half-.24)*.5,start,half-.68,.366,'e5e2d6')
                    roadbed.arrow(-side*half*(.239 if half>5.8 else .45),start+side*3.69,side)
            for a,b in zip([-102,-S,0,S],[-S,0,S,102]):
                begin=a+(3.75 if a else (h,w)[axis])
                end=b-(3.75 if b else (h,w)[axis])
                size=end-begin
                mid=(begin+end)*.5
                for side in (-1,1):
                    band(side*(half-.415),mid,.117,size-7.28,'d4d2c4')
                    band(side*(half-.119),mid,.203,size,'393837',priority=5)
                    for k in range(3):
                        at=begin+3+k*size*.33
                        band(side*(half-.18),at,.32,1.21,'252732',priority=6)
                        for a1 in range(8):
                            band(side*(half-.18),at-.49+a1*.14,.3,.042,'979491',priority=7)
                    for y in range(int(begin+7),int(end-6),5):
                        if half>5.78:band(side*half*.471,y,.121,2.36,'e0ded3')
                        if t.rng.random()>.64:
                            band(side*1.1,y,1.3,.058,'383437',t.rng.uniform(-.5,.5),2)
                    band(side*.118,mid,.108,size-9.8,'edbb4f')
                for j in range(7 if t.city=='davao' else 3):
                    u=t.rng.uniform(-half+.9,half-.9);v=t.rng.uniform(begin+1,end-1)
                    band(u,v,t.rng.uniform(.5,1.35),t.rng.uniform(.65,2.5),
                         t.rng.choice(['46484c','59575a','4d5054']),t.rng.uniform(-.06,.06),1)
                    if j%2==0:
                        for k in range(4):
                            dx=t.rng.uniform(-.09,.09)
                            band(u+dx,v+.19*k,.024,.26,'312f36',dx*4.8,2)
                    if j==5:
                        roadbed.polygon([(u+.39*cos(k*2*pi/9),v+.39*sin(k*2*pi/9)) for k in range(9)],'39393a',2)
                        band(u,v,.29,.18,'454955',priority=3)
            roadbed.finish()
    bounds=(-96,-S,0,S,96)
    for ix,(a,b) in enumerate(zip(bounds,bounds[1:])):
        for iy,(c,d) in enumerate(zip(bounds,bounds[1:])):
            x1=a+(w if a==0 else 3.75)
            x2=b-(w if b==0 else 3.75)
            y1=c+(h if c==0 else 3.75)
            y2=d-(h if d==0 else 3.75)
            x=(x1+x2)*.5;y=(y1+y2)*.5
            W=x2-x1;D=y2-y1
            road.box(x,y,.031,W,D,.226,'c5bfaf' if t.city=='davao' else 'aeb1b1')
            for s in (-1,1):
                road.box(x+s*(W/2-.1),y,.134,.18,D,.052,'eae1cd')
                road.box(x,y+s*(D/2-.1),.134,W,.18,.052,'eae1cd')
                road.slab(x+s*(W/2-2.11),y,.149,.21,D-.48,'e7b957' if t.city=='davao' else 'dde1db')
                road.slab(x,y+s*(D/2-2.11),.149,W-.48,.21,'e7b957' if t.city=='davao' else 'dde1db')
            if abs(x)<S and abs(y)<S:
                for k in range(2,math.floor(W),2):
                    road.slab(x1+k,y,.148,.021,D-.15,'797678')
                for k in range(2,math.floor(D),2):
                    road.slab(x,y1+k,.148,W-.15,.021,'797678')
            # Streetlights run parallel to the lane. High-speed through
            # paths and the accessible crosswalks remain unobstructed.
            if ix==1 or ix==2:
                for k in (10,28):
                    t.lamps(x2-.8 if ix==1 else x1+.8,y1+k,0 if ix==1 else pi)
            if iy==1 or iy==2:
                for k in (10,34):
                    t.lamps(x1+k if x1>0 else x2-k,y2-.8 if iy==1 else y1+.8,pi/2 if iy==1 else -pi/2)
    # End-of-district service islands keep the playable bounds visible.
    for i in range(4):
        yaw=pi*i/2
        for axis in (-S,0,S):
            x,y=turn(0,0,yaw,axis,S+23)
            width=(w,h)[i%2]*1.7 if axis==0 else 6.3
            m=t.mesh('Exit island','streets',(x,y,0),yaw)
            m.box(0,0,.44,width,.69,.88,'b6b1a8')
            for k in range(int(width)):
                m.box(k-width*.5+.55,-.36,.55,.47,.04,.32,'e39f35',roll=.25)
            m.produce()
            t.wall(x,y,.69 if i%2 else width,width if i%2 else .69,.92)
    # Junction plates follow the same polar coordinate convention as
    # the signal gantries in the shared traffic controller.
    titles=['PALMA MARKET','BANGÓY LINK','PARK LOOP','CAMUS WALK'] if t.city=='davao' else ['NINTH GROVE','GALLERY WALK','HIGH STREET','PLAZA LINK']
    for i,label in enumerate(titles):
        a=pi*i/2
        side=h if i%2 else w
        across=w if i%2 else h
        x,z=turn(0,0,-a,side+.66-1.76,across+.656)
        t.sign(label,'',x,z,4.96,2.04,.59,-a,'10674f')
        x,z=turn(0,0,-a,side+.66-1.76,across+.788)
        t.sign('BGC  •  09' if t.city=='bgc' else 'DAVAO  •  01','',x,z,4.96,2.04,.59,pi-a,'105346')
        x,z=turn(0,0,-a,side+.66,across+.412)
        t.sign('30','',x,z,3.78,.56,.61,-a,'efefde','1c273b')
        # Painted pedestrian and traffic sign mounting box.
        sx,sz=turn(0,0,-a,side+.66,across+.53)
        road.box(sx,sz,3.78,.61,.148,.67,'45515a','Metal',rot=-a)
        t.wall(sx,sz,.31,.31,5.56)
    for nodeX in (-S,0,S):
        for nodeY in (-S,0,S):
            if nodeX==0 and nodeY==0:continue
            for i in range(4):
                dx=(w if nodeX==0 else 3.75)+.66
                dz=(h if nodeY==0 else 3.75)+.72
                t.wall(nodeX+(1 if i in [0,1] else -1)*dx,nodeY+(1 if i in [0,3] else -1)*dz,.28,.28,5.57)
    road.produce()

