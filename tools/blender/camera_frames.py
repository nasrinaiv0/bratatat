"""Author the seven fictional Bratatat camera emitters.

blender -b -noaudio --factory-startup -t 4 --python-exit-code 1 -P tools/blender/camera_frames.py
node tools/pack-camera.mjs frames

These are open, illuminated game props. All coordinates use the same
illustration space as the existing gloves, cartridge, reticle and flashes.
"""
import math
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from arena_mesh import (Shell,studio,preview,export,black,rubber,carbon,
                         steel,alloy,nickel,chalk,brass,signal,ice,tint)

scene=studio(320)
names=['Voltstrike','Heartbyte','Solar Flare','Frostline','Redshift','Gold Rush','Toxic Boom']
tips=[756,654,754,825,759,570,764]
enamel=[(.202,.246,.232),(.233,.156,.195),(.33,.255,.15),(.288,.368,.407),
        (.265,.072,.054),(.315,.245,.12),(.197,.224,.123)]
plasma=[ice,(.94,.205,.43),(1,.53,.046),(.18,.693,1),(.97,.11,.032),
        (.933,.624,.075),(.606,.984,.061)]

def spine(s,x0,x1,y,h,w,c):
    # Continuous faceted extrusion. Dark channels separate the top rails.
    def ring(x,r):
        return [(x,y+a*h*r,b*w*r) for a,b in [(.5,-.31),(.5,.31),(.29,.5),(-.34,.5),
               (-.5,.35),(-.5,-.35),(-.34,-.5),(.29,-.5)]]
    s.loft([ring(x0,.83),ring(x0+4,1),ring(x1-6,1),ring(x1,.79)],[tint(c,1.3),c,tint(c,1.24)])

def lamps(s,x,y,z,c,side):
    s.block(x,y,z,42,10,3,black,.87)
    for i in range(4):
        s.block(x-14+i*8,y,z+side*2,5,5.4,.6,c if i<3 else alloy,0,.12)

def chassis(s,i,start,end,w):
    small=i==5
    paint,lit=enamel[i],plasma[i]
    # Rubber grip, layered fore body, cell and thumb pads. The live cell
    # and Halo are articulated separately by the first-person animator.
    spine(s,start,end,-98,82,w,carbon)
    s.slab([(147,-121),(190,-111),(255,-137),(205,-243),(146,-224),(180,-152)],0,51,rubber,3)
    s.block(189,-190,0,47,105,54,carbon,5,-.39)
    s.block(167,-236,0,66,16,62,rubber,4,.32)
    s.block(165,-239,0,64,4,64,paint,1,.32)
    s.block(244,-145,0,117,14,46,black,3)
    s.block(228,-161,0,16,28,12,brass,2,-.22)
    s.block(256,-184,0,78,10,19,steel,2)
    s.block(300,-163,0,12,52,22,steel,2,-.4)
    s.block(329 if not small else 268,-138,0,77,33,64,rubber,5)
    # The crown lies below the open line of the scope even at maximum ADS.
    s.block(295,-54,0,166,12,53,black,2)
    s.block(291,-46,0,69,10,69,alloy,2)
    s.block(291,-44,0,62,7,73,carbon,1.3)
    s.block(290,-43,0,41,8,76,black,1.6)
    rear=start-4
    spine(s,rear,256,-96,86,w*.98,steel)
    s.block(start+23,-104,0,48,78,w*1.07,carbon,5)
    s.block(start+31,-62,0,44,12,w*.73,rubber,2)
    # Visible telemetry panel at the back, pilot's identification bars.
    s.block(rear-2,-91,0,13,49,w*.76,black,4)
    s.block(rear-8,-93,0,4,32,w*.64,steel,1.5)
    s.block(rear-10,-89,0,2.7,15,w*.49,rubber,1.2)
    for j in range(5):
        s.block(rear-11.6,-89,(j-2)*w*.077,.72,7,w*.048,lit if j<3 else alloy)
    for j in range(i+1):s.block(rear-10.5,-102,(j-i*.5)*3.6,1.3,2,2,nickel)
    for j in range(3 if small else 6):
        s.block(start+12+j*12,-50,0,9,9,38,rubber if j%3 else carbon,1.25)
        s.block(start+10+j*12,-45,0,1.8,.65,26,steel)
    # Ceramic colour insets read as an adjustable finish after baking.
    for a in (-1,1):
        face=a*(w*.5+1)
        s.slab([(start+4,-72),(start+39,-63),(243,-73),(263,-91),(237,-119),
                (188,-129),(start+12,-116)],face,9,paint,2.7)
        s.block(start+43,-76,face+5*a,61,6,2,alloy,0,.06)
        s.block(start+30,-77,face+6*a,24,3,1,lit,0,.06)
        for j in range(4):
            s.block(start+19+9*j,-100,face+5*a,5,29,3,carbon,0,-.18)
            s.block(start+20+9*j,-99,face+6.7*a,2,26,.9,black,0,-.18)
        s.stud(223,-96,face+5.4*a,5)
        s.block(197,-188,28*a,35,70,6,black,1.9,-.38)
        for j in range(7):
            s.block(185+j*3.5,-215+j*8.2,a*31,31,3.6,2,carbon,0,.33)
        s.block(292,-92,face,94,56,14,carbon,4)
        s.block(292,-81,face+8*a,85,23,6,steel,2)
        s.block(283,-81,face+11*a,57,13,2,rubber,1)
        s.block(285,-82,face+12*a,34,4,1,lit)
        for j in range(3):
            s.block(258+j*10,-103,face+7.7*a,6,10,3,alloy,0,-.21)
        s.stud(321,-106,face+7*a,5)
        s.stud(234,-51,a*19,3,'y')
        s.stud(rear-8,-75,a*w*.26,3,'x')
        if not small:
            s.slab([(340,-71),(411,-59),(468,-91),(407,-126),(360,-131)],
                   face,11,paint,2.3)
            lamps(s,383,-92,face+a*6,lit,a)
            s.stud(356,-95,face+a*5.7,4)
            s.block(400,-123,face+a*5,57,3,2,steel,0,.15)
    # Top controls and calibration chevrons visible from a low ready pose.
    s.block(360,-51,0,64,14,48,steel,2.7)
    s.block(359,-43,0,57,4,38,black,1.3)
    for a in (-1,1):
        s.block(360,-40,a*9,28,1.2,3,lit)
        s.block(322,-47,33*a,33,5,5,nickel,.7)
        s.block(276,-46,37*a,20,7,9,rubber,.8)
        s.stud(274,-46,42*a,3)
    if i==5:return
    for j in range(4):
        s.block(409+j*13,-48,0,9,10,38,carbon,1.6)

def coil(s,tip,r,lit):
    s.drum(tip,-96,0,[
        (-92,.83*r,rubber),(-85,r,steel),(-76,r,carbon),(-74,.95*r,rubber),
        (-70,.95*r,brass),(-66,.93*r,carbon),(-64,1.1*r,carbon),(-48,1.1*r,steel),
        (-46,.89*r,black),(-32,.89*r,steel),(-30,1.05*r,steel),(-23,1.05*r,rubber),
        (-22,.9*r,lit),(-19,.9*r,rubber),(-17,r,carbon),(-2,r,alloy),
        (0,.84*r,steel),(0,.6*r,black),(-6,.57*r,lit),(-7,.3*r,lit)],16,angle=.19635)
    for j in range(8):
        a=math.tau*j/8
        s.cylinder(tip-55,-96+1.09*r*math.cos(a),1.09*r*math.sin(a),1.6,15,alloy,6)

def frame(i,simple=False):
    s=Shell(simple)
    start=[112,136,116,107,108,158,100][i]
    end=[594,534,601,552,608,460,588][i]
    w=[83,75,85,74,88,64,92][i]
    size=[24,21,25,19,34,21,41][i]
    paint,lit,tip=enamel[i],plasma[i],tips[i]
    chassis(s,i,start,end,w)
    # Each family has a separate profile, barrel jacket and energy conduit.
    s.cylinder((tip+end-80)*.5,-96,0,size*.72,tip-end+12,rubber,16)
    coil(s,tip,size,lit)
    if i==0: # Voltstrike. Split forward ceramic jacket, electric blue channel.
        spine(s,427,640,-95,78,76,rubber)
        for a in (-1,1):
            s.slab([(429,-90),(502,-62),(625,-62),(647,-81),(617,-114),(493,-129)],
                   a*41,12,paint,3)
            s.block(548,-95,49*a,148,23,5,black,1.6)
            s.block(550,-94,52*a,133,7,3,lit)
            for j in range(7):
                s.block(493+j*19,-94,a*54,9,31,5,steel,.9,.23)
            for x in [461,632]:s.stud(x,-88,a*48,4)
        for j in range(9):s.block(462+j*18,-52,0,13,10,52,carbon,1.2)
        s.block(480,-155,0,53,76,49,rubber,5,-.21)
        for j in range(5):s.block(469+j*2.5,-181+j*11,0,58,4,51,carbon,.68,-.21)
    if i==1: # Heartbyte. Compact fins and a split annular accelerator.
        s.drum(509,-96,0,[(-66,39,rubber),(-32,43,paint),(-22,44,carbon),(-21,41,lit),
               (23,40,steel),(27,44,carbon),(51,39,steel),(57,33,steel)],12)
        for a in (-1,1):
            for j in range(3):s.block(476+j*25,-97,40*a,14,65,18,paint,3,-.25)
            s.block(560,-93,38*a,57,28,13,carbon,2)
            s.block(570,-93,46*a,28,5,2,lit)
            s.stud(542,-93,45*a,4)
            for j in range(3):s.block(151+j*13,-56,a*29,6,11,7,lit,1)
        for j in range(3):s.cylinder(495+j*19,-96,0,46,6,steel,16)
        s.block(395,-140,0,72,28,57,steel,2.6,.18)
    if i==2: # Solar Flare. Open twin struts around a glowing collector.
        spine(s,401,637,-95,81,74,carbon)
        for a in (-1,1):
            s.slab([(445,-95),(470,-61),(619,-60),(656,-98),(639,-116),(486,-126)],
                   41*a,14,paint,3)
            s.slab([(485,-90),(514,-42),(596,-42),(629,-78),(595,-66),(528,-66),(508,-104)],
                   a*29,13,carbon,2.6)
            s.block(555,-47,a*36,81,6,3,alloy,1)
            s.block(548,-93,a*50,142,34,11,black,3)
            s.block(550,-91,a*56,125,21,4,brass,2)
            for j in range(7):
                s.block(498+j*17,-90,a*59,10,26,4,carbon,.5,-.29)
                s.block(495+j*17,-92,a*61.2,3,14,1,lit,0,-.29)
            s.stud(636,-95,49*a,4)
            s.block(454,-132,29*a,43,16,8,steel,2.4)
        s.block(555,-44,0,93,12,65,paint,2)
        for j in range(3):s.block(532+j*18,-37,0,11,2,35,rubber,.65)
        s.drum(653,-96,0,[(-33,36,carbon),(-18,37,brass),(-12,36,black),(-10,29,lit),
               (-6,29,black),(-5,34,steel),(9,34,carbon),(19,22,carbon)],12)
    if i==3: # Frostline. Long tapered vanes and a cold induction spine.
        s.drum(519,-96,0,[(-56,32,carbon),(7,32,black),(12,30,steel),(161,24,alloy),
               (166,22,black),(171,24,paint),(201,23,black),(224,16,rubber)],12)
        for a in (-1,1):
            s.slab([(392,-68),(511,-57),(647,-76),(592,-99),(460,-120),(406,-107)],
                   a*35,12,paint,2.8)
            s.block(493,-81,a*42,119,13,3,black,1)
            s.block(496,-81,a*44,90,4,1,lit)
            for j in range(3):s.stud(457+j*33,-102,a*41,4)
            s.block(562,-100,a*32,138,9,8,steel,1.6)
        for j in range(5):s.cylinder(641+j*13,-96,0,27-j*.5,5,carbon,12)
        s.block(405,-53,0,86,17,52,paint,2.1)
        s.block(429,-43,0,19,7,34,alloy,1)
        s.block(337,-71,-59,24,29,34,rubber,3)
        s.cylinder(337,-70,-75,18,18,alloy,12,'z')
        s.stud(337,-70,-85,9)
    if i==4: # Redshift. Double luminous tube and a broad heat shield.
        s.cylinder(516,-148,0,23,296,rubber)
        s.drum(648,-148,0,[(-68,26,steel),(-45,27,carbon),(-7,27,alloy),(-2,22,black),
                              (0,18,lit),(3,18,black),(6,21,carbon),(12,18,steel)],12)
        for a in (-1,1):
            s.slab([(391,-91),(453,-61),(609,-63),(660,-94),(615,-151),(494,-164),(438,-141)],
                   a*40,15,paint,3)
            s.block(540,-108,a*48,155,47,7,rubber,2.3)
            for j in range(8):
                s.block(470+j*19,-109,a*52,12,52,11,carbon,1.35,.23)
            s.block(524,-77,49*a,109,5,4,brass)
            s.block(523,-76,52*a,41,2,2,lit)
            s.stud(627,-97,a*49,6)
        for j in range(7):s.block(482+17*j,-52,0,13,10,46,carbon,1)
        s.block(603,-72,0,41,47,54,steel,4)
    if i==5: # Gold Rush. Slim single-hand frame, fluted side channels.
        spine(s,198,475,-90,63,62,steel)
        s.block(394,-115,0,149,33,72,rubber,4)
        for a in (-1,1):
            s.block(414,-82,35*a,119,39,15,paint,2.6)
            s.block(437,-89,43*a,56,13,3,black,1)
            s.block(437,-89,45*a,44,4,1,lit)
            for j in range(4):
                s.block(362+j*10,-79,43*a,6,29,4,carbon,.85,.3)
            s.stud(449,-116,36*a,4)
            s.block(240,-149,27*a,111,7,5,brass,1)
        for j in range(3):
            s.block(405+j*16,-54,0,11,9,46,paint,1.5)
    if i==6: # Toxic Boom. Three concentric arrays around the emerald core.
        for a in (-1,1):
            s.drum(423,-132,a*48,[(-19,51,black),(-11,54,carbon),(7,54,steel),(10,47,rubber),
                   (12,44,brass),(14,41,carbon),(20,39,black),(22,29,lit),(23,23,steel),
                   (26,22,carbon),(28,9,lit)],16,'z')
            s.block(509,-94,a*48,112,42,15,paint,3)
            for j in range(5):s.block(472+17*j,-94,a*56,8,27,6,rubber,.75,.21)
            s.block(316,-54,46*a,78,11,9,paint,2)
        for j in range(4):
            s.drum(565+29*j,-96,0,[(-9,45,black),(-6,51,paint),(8,51,steel),(12,47,lit),(17,45,black)],12)
        s.block(480,-145,0,201,44,65,carbon,4)
        for j in range(4):s.block(439+j*29,-164,0,22,17,70,steel,2)
    return s.bake(('Lite' if simple else 'Frame')+str(i))

objects=[]
for i in range(len(names)):
    part=frame(i)
    export('camera-frame-'+str(i),[part])
    part.hide_render=True
    objects.append(part)
    low=frame(i,True)
    export('camera-lite-'+str(i),[low])
    low.hide_render=True
    low.hide_set(True)

# Arrange the source scene after export. Each game file retains its local
# mounting coordinates and a single draw for its full surface.
for i,part in enumerate(objects):
    z=[405,135,-135,-405][i//2]
    x=0 if i==6 else (-402 if i%2==0 else 402)
    part.location=(x-(tips[i]+115)*.5,0,z+136)
preview('CameraFrames',objects,1810,(-405,-2650,1010),(1810,1250))
