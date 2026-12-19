"""Bratatat Wisp. One virtual carrier with two detachable counter-rotors.
blender -b -noaudio --factory-startup -t 4 --python-exit-code 1 -P tools/blender/camera_drone.py
node tools/pack-camera.mjs drone
"""
import math
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from arena_mesh import Shell,studio,preview,export,black,rubber,carbon,steel,alloy,nickel,chalk,brass,ice

scene=studio()
ceramic=(.353,.4,.416)
mask=(.013,.855,.966)
emitter=(.012,.313,.444)

def vehicle(simple):
    s=Shell(simple)
    shell=[(-24,14,rubber),(-16,20,carbon),(-6,22,ceramic),(9,22,steel),
           (16,20,carbon),(20,15,black),(21,13,mask),(21.5,11,black),
           (22.5,10,steel),(23,8,rubber),(21,6,emitter),(25,5,mask),(25.6,3,mask)]
    if simple:shell=[shell[j] for j in (0,2,4,6,7,9,11,12)]
    s.drum(0,-2,0,shell,8 if simple else 16,'z',math.pi/8)
    s.block(0,19,-4,29,8,34,carbon,2.4)
    s.block(0,22,1,20,4.5,21,steel,1.7)
    s.block(0,23.9,1,16,2,13,rubber,.69)
    s.block(0,17,14,17,4,4,mask,.6)
    s.block(0,-23,1,22,9,28,carbon,2)
    s.block(0,-27,0,14,3,18,ceramic,.7)
    s.block(0,-18,13,21,8,13,rubber,2)
    s.block(0,-18,20,13,1.8,2.2,emitter)
    # Rear service hatch, energy gauge and status lights are visible while
    # the companion tracks a virtual target ahead of its owner.
    s.drum(0,-2,0,[(-27,11,rubber),(-26,12,ceramic),(-24,14,steel)],8,'z')
    s.block(0,-1,-27,15,9,2,black,.7)
    s.block(0,14,-18,18,3,4,mask,.52)
    for j in range(4):
        s.block((j-1.5)*3,-1,-28,1.82,4.3,1,mask if j<3 else steel,.2)
    for sign in (-1,1):
        # The luminous mouth of each virtual emitter is at (+/-19,-15,29).
        # These are the same two hardpoints used by the pulse simulation.
        if simple:
            s.cylinder(sign*19,-15,18,4,20,steel,6,'z')
            s.cylinder(sign*19,-15,28,3,2,mask,6,'z')
        else:
            s.drum(sign*19,-15,0,[(6,5.7,rubber),(11,6.4,ceramic),
                (15,5.5,steel),(16,4,rubber),(18,4,mask),(20,4,black),
                (23,4.9,steel),(26,4.9,carbon),(28,4.8,alloy),(29,4,carbon),
                (29.1,2.7,mask),(28,1.9,emitter)],10,'z',math.pi/10)
            s.block(sign*19,-15,2,8,7,9,carbon,1.5)
            s.block(sign*12,-11,-19,4,5,4,mask,1.3)
            s.block(sign*16,-7,-17,5,12,6,steel,1.5,.23*sign)
            for j in range(4):
                s.block(sign*15,-7+2.3*j,-20,4,1,3,black,.22)
        # The ducts are open. Blades turn in local space inside each lip.
        x=sign*54
        rings=[(-6,20.5,carbon),(-4,23,steel),(-1,23,carbon),(.4,23,mask),
               (1.7,23.3,carbon),(6,23,alloy),(7,22,steel),(7,19.3,rubber),
               (5,18.6,rubber),(-4,18.6,steel),(-6,20.5,steel)]
        if simple:rings=[rings[j] for j in (0,1,3,4,6,7,9,10)]
        # Generate as connected loops with no caps across the aperture.
        n=10 if simple else 18
        loops=[[(x+math.cos(j*math.tau/n)*r,10+y,-3+math.sin(j*math.tau/n)*r) for j in range(n)]
               for y,r,_ in rings]
        s.loft(loops,[c for _,_,c in rings[:-1]],cap=False)
        s.cylinder(x,7,-3,5,10,carbon,8,'y')
        s.cylinder(x,9,-3,3.4,2,mask,8,'y')
        s.block(x,6,-3,38,2,3,black)
        s.block(x,6,-3,3,2,38,black)
        s.slab([(sign*a,b) for a,b in [(12,6),(27,14),(36,10),(36,3),(19,-7)]],-4,21,carbon,1.8)
        s.slab([(sign*a,b) for a,b in [(10,11),(16,16),(26,12),(29,-7),(13,-17),(18,0)]],10,11,ceramic,1.4)
        s.block(sign*25,-4,16,3.5,10,4,mask,.69,-sign*.46)
        s.block(sign*27,-6,-5,8,16,9,rubber,1.1,-sign*.28)
        s.block(sign*30,-17,-3,3.6,16,4,steel,.8,sign*.29)
        s.block(sign*32,-25,-1,8,4,20,rubber,.9)
        s.block(sign*22,20,-17,6,21,6,carbon,1.7,-sign*.28)
        s.block(sign*24,29,-17,5,4,5,mask,.65,-sign*.28)
        if not simple:
            for j in range(8):
                a=math.tau*j/8
                px=math.cos(a)*21
                pz=math.sin(a)*21
                s.cylinder(x+px,16.98,-3+pz,1.04,.8,rubber,6,'y')
            s.block(sign*60,12,18,13,6,4,black,1.1)
            s.block(sign*60,12,20.4,9,2.25,1,mask)
            s.block(sign*18,-18,0,6,9,23,carbon,.95,sign*.19)
            s.stud(sign*22,8,16,2.8)
            s.stud(sign*34,9,8,2)
            s.block(sign*71,11,11,8,9,9,ceramic,1.5)
            for j in range(3):
                s.block(sign*23,3+j*2.5,16,5,1,1.4,carbon,0,-sign*.19)
                s.block(sign*(48+5*j),9,19,2,3,2,alloy)
            for j in range(4):
                theta=math.pi*.5*j+math.pi*.25
                s.block(x+21*math.cos(theta),17,-3+21*math.sin(theta),2.7,1.7,2.7,brass)
    return s.bake('WispLite' if simple else 'Wisp',metal=.58,rough=.32)

high=vehicle(False)
high.hide_render=True
low=vehicle(True)
low.hide_render=True
def turbine(simple):
    # Swept, pitched stator-side blades. Pairs counter-rotate in the game.
    s=Shell(simple)
    count=5 if simple else 7
    for j in range(count):
        a=math.tau*j/count
        rings=[]
        for v in ([0,.62,1.] if simple else [0,.21,.52,.79,.9,1.]):
            r=2.85+14.71*v
            theta=a+.39*v*v-.13*v
            w=1.21+1.57*math.sin(math.pi*v*.92)
            pitch=.69-.51*v
            profiles=[(-1,-.26),(-.93,.24),(.33,.48),(1,-.12),(.5,-.32)]
            if simple:profiles=[(-1,-.19),(-.72,.33),(1,0),(.27,-.32)]
            ring=[]
            for f,h in profiles:
                d=w*f*math.cos(pitch)
                y=h*.64-f*w*math.sin(pitch)+.53*v*v
                ring.append((r*math.cos(theta)-d*math.sin(theta),y,r*math.sin(theta)+d*math.cos(theta)))
            rings.append(ring)
        s.loft(rings,[carbon,alloy] if simple else [steel,carbon,carbon,nickel,black])
    s.drum(0,0,0,[(-1.4,4,black),(0,4.4,steel),(.9,4,carbon),(1.4,3,rubber),
                     (1.8,1.9,mask)],6 if simple else 10,'y')
    return s.bake('RotorLite' if simple else 'Rotor',metal=.62,rough=.34)

rotor=turbine(False)
rotor.hide_render=True
rotorlite=turbine(True)
rotorlite.hide_render=True
export('camera-drone',[high,low,rotor,rotorlite])
rotorlite.hide_set(True)
rotor.hide_render=False
high.hide_render=False
low.hide_set(True)
rotor.location=(-54,3,11.3)
second=rotor.copy()
scene.collection.objects.link(second)
second.location=(54,3,11.3)
second.rotation_euler.z=1.17
preview('Wisp',[high,rotor,second],183,(-129,-201,163),(1100,670))
