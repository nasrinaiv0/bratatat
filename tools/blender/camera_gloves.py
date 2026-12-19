"""Loom, an articulated glove and forearm for the Bratatat camera.
Blender 5 authoring coordinates are shared with the camera gear illustrations.
The rest pose runs along +X. A mirrored instance supplies the support hand.

blender -b -noaudio --factory-startup -t 4 --python-exit-code 1 -P tools/blender/camera_gloves.py
node tools/pack-camera.mjs hands
"""
import math
from pathlib import Path
import sys
import bpy
from mathutils import Vector
sys.path.insert(0,str(Path(__file__).resolve().parent))
from arena_mesh import Shell,studio,preview,export,black,rubber,carbon,steel,alloy,brass,ice,tint

scene=studio()
fabric=(.065,.074,.078)
knit=(.088,.105,.106)
kevlar=(.038,.045,.046)
leather=(.027,.024,.023)
patch=(.129,.143,.133)
thread=(.224,.255,.222)
webbing=(.079,.085,.071)
tab=(.677,.224,.044)
# First joint, lateral offset, palm-side offset, segment lengths and radii.
digits=[
    ('Index',78,27,0,(38,24,21),(11,10,9)),
    ('Middle',80,7,.8,(42,26,22),(11.8,10.4,9.7)),
    ('Ring',76,-13,.5,(39,24,20),(11,10,9.3)),
    ('Little',68,-31,-1,(31,20,17),(9.7,8.7,8.2)),
    ('Thumb',17,26,-12,(33,29,24),(15.8,13,12.3))]

def skeleton():
    data=bpy.data.armatures.new('Loom')
    rig=bpy.data.objects.new('Loom',data)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active=rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    def bone(name,a,b,parent=None):
        joint=data.edit_bones.new(name)
        joint.head=(a[0],-a[2],a[1])
        joint.tail=(b[0],-b[2],b[1])
        if parent:joint.parent=data.edit_bones[parent]
    bone('Wrist',(0,0,0),(59,0,0))
    bone('Sleeve',(0,0,0),(-342,0,0),'Wrist')
    for name,x,y,z,lengths,_ in digits:
        for j,w in enumerate(lengths):
            bone(name+str(j),(x,y,z),(x+w,y,z),'Wrist' if j==0 else name+str(j-1))
            x+=w
    bpy.ops.object.mode_set(mode='OBJECT')
    rig.show_in_front=True
    return rig

class Loom(Shell):
    def __init__(self,simple):
        super().__init__(simple)
        self.weights=[]
        self.smooth=[]
    def bind(self,bone):
        self.weights.extend([{bone:1}]*(len(self.vertices)-len(self.weights)))

    def fabric(self,profile,c,n,wrinkle=0,weights=None,closed=True):
        self.bind('Wrist')
        start=len(self.faces)
        count=n//2 if self.simple else n
        rows=[]
        for x,y,z,r,h,*twist in profile:
            row=[]
            for j in range(count):
                theta=j*math.tau/count
                spread=1+wrinkle*(.56*math.sin(theta*4+x*.037)+.46*math.sin(theta*7-x*.082))
                dx=twist[0]*math.sin(theta+.37) if twist else 0
                row.append((x+dx,y+r*math.cos(theta)*spread,z+h*math.sin(theta)*spread))
                if weights:self.weights.append(weights(x+dx))
            rows.append(row)
        bands=[c]*len(rows) if isinstance(c,tuple) else c
        self.loft(rows,bands[:len(rows)-1],closed)
        self.smooth.extend(range(start,len(self.faces)))
        if not weights:self.bind('Wrist')

    def stitch(self,x,y,z,length,a=0,material=thread):
        if self.simple:return
        for j in range(int(length/5)):
            self.block(x+j*5*math.cos(a),y+j*5*math.sin(a),z,3.5,.87,.68,material,0,a)

    def sleeve(self):
        # Loose technical textile, tailoring folds, elastic ribbing and
        # two independently rotating cuff seals hide the bending wrist.
        def anchor(x):
            f=min(1,max(0,(-x-1)/26))
            return {'Wrist':1-f,'Sleeve':f}
        rows=[(-366,-2,1,64,61),(-334,1,2,65,62,3),(-275,-2,1,63,57,-7),
              (-212,3,2,58,55,6),(-176,1,-1,57,52,4),(-154,3,1,54,51,-5),
              (-143,3,0,58,56,-8),(-135,1,0,52,49,-4),(-119,2,-1,51,50,2),
              (-113,3,1,53,52,5),(-103,0,0,49,47,3),(-85,-1,2,52,51,-5),
              (-75,2,3,54,51,-4),(-67,0,1,47,46,-2),(-56,0,1,45,42),
              (-49,0,0,41,40),(-34,0,0,37,37),(-10,0,0,34,33),(10,0,0,31,29)]
        self.fabric(rows,[webbing,webbing,fabric,fabric,webbing,fabric,kevlar,webbing,
                    webbing,fabric,fabric,knit,kevlar,fabric,kevlar,carbon,rubber,rubber],24,.048,anchor)
        self.fabric([(-73,0,0,48,46),(-69,0,0,50,49),(-65,0,0,48,47),
                     (-56,0,0,46,45),(-52,0,0,45,43),(-50,0,0,42,41)],
                    [leather,kevlar,knit,kevlar,leather],20,.01,anchor)
        for i in range(4 if not self.simple else 2):
            x=-52+i*7
            self.fabric([(x,0,0,41,40),(x+2,0,0,43,42),(x+5,0,0,42,41),
                         (x+6,0,0,39,38)],[rubber,kevlar,leather],16,0,anchor)
        self.fabric([(-44,0,0,40,40),(-39,0,0,43,45),(-26,0,0,42,42),(-23,0,0,41,40),
                     (-15,0,0,42,40),(-12,0,0,40,38),(-11,0,0,34,34)],
                    [rubber,kevlar,fabric,kevlar,leather,carbon],24,0,anchor)
        self.block(-30,1,40,26,54,15,rubber,3,.1)
        self.block(-29,1,48,20,43,4.5,fabric,1.7,.1)
        self.block(-27,0,51,14,31,3,carbon,1,.1)
        for i in range(3):
            self.block(-26-i*.53,-7+i*7,53,9,3,2,tab if i==2 else alloy,.41,.17)
        self.stitch(-40,19,49,20)
        self.stitch(-39,-18,49,20)
        self.bind('Sleeve')

    def hand(self):
        def wrist(x):
            f=min(.77,max(0,(-x+1)/22))
            return {'Wrist':1-f,'Sleeve':f}
        self.fabric([(-21,0,0,28,24),(-10,0,0,34,26),(1,-.5,1,34,25,2),
                     (11,-1,1,37,24,1),(22,-1,2,39,23),(39,-2,3,44,22),
                     (56,-2,3,44,21),(67,-1,3,42,20,-3),(75,3,3,38,15,-4),
                     (81,9,1,29,11),(85,12,0,19,7)],
                    [leather,kevlar,rubber,fabric,knit,fabric,kevlar,kevlar,knit,leather],24,.014,wrist)
        # Reinforced palm, outer seam, metacarpal shell and knuckle pads.
        self.fabric([(6,8,-12,22,5),(20,9,-13,27,14),(39,9,-14,28,13),
                     (59,12,-12,22,9),(65,12,-7,12,5)],leather,16)
        self.slab([(1,15),(6,28),(23,32),(44,22),(46,-18),(25,-31),(8,-27),
                   (1,-12)],18,13,kevlar,3)
        self.slab([(8,14),(12,23),(27,23),(38,16),(35,-18),(22,-24),(12,-20),
                   (7,-9)],23.6,8,webbing,2.4)
        self.block(21,0,27.9,14,32,5,rubber,2,.1)
        for i in range(3):self.block(21-i,-8+i*8,30.7,10,3,1.5,tab if i==1 else patch,0,.14)
        self.stitch(9,23,26,30,-.19)
        self.stitch(10,-20,26,26,.08)
        for i in range(4):
            y=27-i*19
            x=[60,64,61,54][i]
            z=[15.3,19,18.8,14.5][i]
            self.block(x-1,y,z,35,20,16,leather,5.5,-.02+i*.047)
            self.block(x,y,z+7,26,15.7,9,carbon,3.6,-.07+i*.047)
            if not self.simple:
                for j in range(3):
                    self.block(x-4+j*5,y,z+11.5,2.4,10,2.1,kevlar,.49,.12)
            self.stitch(x-19,y-7,z+8,16,.03)
            self.block(x+7,y,-11,25,15,9,leather,3.8)
        self.bind('Wrist')

    def finger(self,name,x,y,z,lengths,radii):
        # Topology follows the three hinge centres. Small weight overlaps
        # keep the textile bridge continuous while the fingers curl.
        index=name=='Index'
        thumb=name=='Thumb'
        if thumb:y+=5
        x0=x
        pivots=[x,x+lengths[0],x+lengths[0]+lengths[1]]
        def blend(at):
            for j,k in reversed(list(enumerate(pivots))):
                if at<k-9:continue
                u=min(1,(at-k+9)/18)
                return {name+str(j):u,(name+str(j-1) if j else 'Wrist'):1-u}
            return {'Wrist':1}
        rows=[]
        cloth=[]
        for j,(size,r) in enumerate(zip(lengths,radii)):
            splay=(1 if thumb else -.14)*j
            section=[(0,1.03),(.22,1.02),(.71,.96),(.87,.925),(.945,.997)]
            if self.simple:section=[(0,1.03),(.61,.955),(.9,.99)]
            if j==2:section=[(0,1.025),(.39,1),(.66,.94),(.84,.82),(.955,.55),(1,.22)]
            for phase,radius in section:
                rows.append((x+size*phase,y+splay,z,r*radius*.943,r*radius*1.11))
                cloth.append(rubber if phase>=.86 and j!=2 else leather if j==2 else fabric)
            x+=size
        self.fabric(rows,cloth,14 if not self.simple else 16,.012,blend)
        x=x0
        for j,(size,r) in enumerate(zip(lengths,radii)):
            center=x+size*.48
            self.block(center,y,z+.94*r,size*(.7 if j<2 else .57),r*1.32,r*.62,
                       kevlar if j<2 else carbon,min(2.3,.16*r))
            if j==0 or not self.simple:
                self.block(center-.5,y,z+1.24*r,size*.48,r*.97,r*.28,
                           fabric if index or thumb else rubber,1)
                self.block(center,y,z-.997*r,size*.72,r*1.24,r*.45,leather,1.35)
            if not self.simple:
                for k in (-1,1):
                    self.block(center+k*size*.12,y,z+1.39*r,1.12,r*.73,.81,patch,0,.13)
                self.stitch(x+.14*size,y-r*.82,z+r*.63,size*.66)
            self.bind(name+str(j))
            x+=size

    def rig(self,rig):
        self.sleeve()
        self.hand()
        for d in digits:self.finger(*d)
        assert len(self.weights)==len(self.vertices)
        obj=self.bake('LoomLite' if self.simple else 'LoomShell',metal=.085,rough=.805,contrast=.57)
        mesh=obj.data
        for j in self.smooth:mesh.polygons[j].use_smooth=True
        mesh.update()
        groups={b.name:obj.vertex_groups.new(name=b.name) for b in rig.data.bones}
        for i,links in enumerate(self.weights):
            for key,weight in links.items():
                if weight>0:groups[key].add([i],weight,'REPLACE')
        obj.modifiers.new('Loom skin','ARMATURE').object=rig
        obj.parent=rig
        return obj

rig=skeleton()
high=Loom(False).rig(rig)
high.hide_render=True
low=Loom(True).rig(rig)
low.hide_render=True
export('camera-glove',[rig,high,low])
low.hide_set(True)
high.hide_render=False
for name,*_ in digits:
    for j,value in enumerate((.25,.5,.4) if name=='Index' else (.4,.76,.6)):
        b=rig.pose.bones[name+str(j)]
        b.rotation_mode='XYZ'
        b.rotation_euler.z=value
        if name=='Thumb' and j==0:b.rotation_euler.x=.47
rig.location=(-6,0,0)
rig.rotation_euler.z=-.32
preview('Loom',[high],475,(115,-652,290),(1330,710))
