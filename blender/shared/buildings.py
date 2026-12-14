from town import *
from architecture import ribbon
from retail import brands

def shade_fins(t,x,y,h,yaw,count=11):
    # Parametric sun screen in the .blend master. Instance and realize the
    # same aluminium fin along a line before serialization to glTF.
    m=t.mesh('Tropical sun screen','facade',(x,y,h),yaw)
    m.box(0,0,0,.105,.43,2.85,'a49e93','Metal',rot=.46)
    obj=m.produce()
    modifier=obj.modifiers.new('Repeat sun fins','NODES')
    g=bpy.data.node_groups.new('Facade sun fins','GeometryNodeTree')
    modifier.node_group=g
    for mode in ('INPUT','OUTPUT'):
        g.interface.new_socket(name='Geometry',in_out=mode,socket_type='NodeSocketGeometry')
    node_in=g.nodes.new('NodeGroupInput')
    line=g.nodes.new('GeometryNodeMeshLine')
    line.inputs['Count'].default_value=count
    line.inputs['Offset'].default_value=(.41,0,0)
    inst=g.nodes.new('GeometryNodeInstanceOnPoints')
    real=g.nodes.new('GeometryNodeRealizeInstances')
    node_out=g.nodes.new('NodeGroupOutput')
    g.links.new(line.outputs['Mesh'],inst.inputs['Points'])
    g.links.new(node_in.outputs[0],inst.inputs['Instance'])
    g.links.new(inst.outputs['Instances'],real.inputs['Geometry'])
    g.links.new(real.outputs['Geometry'],node_out.inputs[0])
    for i,n in enumerate([line,node_in,inst,real,node_out]):n.location=(i*235, (i==0)*180)

def block(t,x,y,w,d,stories,rot=0,kind=None,urban=False,near=True):
    """Street-facing podium, upper stories and a separate close-detail stream."""
    rng=t.rng
    level=3.23 if not urban else 3.76
    h=4.1+level*(stories-1)
    body=rng.choice(['b1b7b5','ccc1af','c18468','d1b49c','92a99e','e2d9c5'] if not urban else ['8996a6','b3bbbf','c3c5c9','8c928f'])
    glass=rng.choice(['516775','345064','446375','477077','3e5a72'])
    edge='3e4652' if not urban else '516073'
    roof='9c9e9a'
    name=brands[kind][0] if kind else 'Residence' if not urban else 'Tower'
    m=t.mesh(name+' block','blocks' if near else 'skyline',(x,y,.14),rot)
    n=t.mesh(name+' details','facade',(x,y,.14),rot) if near else m
    B=m.box;N=n.box
    if abs(sin(rot))>.5:t.wall(x,y,d,w,h+.2)
    else:t.wall(x,y,w,d,h+.2)
    B(0,0,h/2,w,d,h,body,'Stone' if near else 'CityWall')
    B(0,0,h+.16,w+.26,d+.25,.31,roof)
    B(w*.14,d*.06,h+.75,w*.37,d*.33,1.33,shade(roof,.85))
    if not near:
        for s in (-1,1):
            B(0,s*(d/2+.03),h*.52,w*.88,.09,h*.82,glass,'Curtain')
            B(s*(w/2+.03),0,h*.52,.09,d*.91,h*.87,glass,'Curtain')
        for j in range(1,stories,2):
            B(0,0,j*level,w+.27,d+.27,.23,body)
        return m.produce()
    ribbon(t,n,w,d,h,level,stories,body,edge,urban)
    # Parapets, service core, rainwater pipes and condensers.
    for i in range(3):
        N(-w*.34,-d*.24+1.2*i,h+.61,1.19,.99,.84,shade(roof,1.28))
        N(-w*.34,-d*.24+1.2*i,h+1.05,.89,.73,.07,edge,'Metal')
    N(w*.26,0,h+2.83,.065,.065,3.51,edge)
    for s in (-1,1):
        B(s*w*.46,0,h*.5,.26,d+.17,h,shade(body,.82))
        B(0,s*d*.46,h*.5,w+.15,.26,h,shade(body,.83))
        N(s*(w*.5-.4),-d*.5-.22,h*.5,.13,.16,h,'64737a','Metal')
        for j in range(1,stories):
            z=4.1+(j-.5)*level
            B(s*(w*.5+.04),0,z,.136,d*.77,level*.61,glass,'Glass')
            for q in range(1,4):
                N(s*(w*.5+.12),d*(q*.19-.38),z,.061,.14,level*.62,body)
    # Retail frontage with a canopy, service bay or glass lobby.
    B(0,-d*.5-.04,1.77,w*.9,.14,2.89,glass,'Glass')
    B(0,-d*.5-.76,3,w+.3,1.84,.162,edge,'Metal')
    B(0,-d*.5-1.67,2.97,w+.27,.093,.072,'ffecba','Light')
    for j in range(max(3,int(w/2.25))):
        q=(j/max(2,int(w/2.25)-1)-.5)*w*.9
        N(q,-d*.5-.13,1.62,.142,.14,3.21,edge)
    if kind:
        name,tag,bg,fg=brands[kind]
        B(0,-d*.5-.19,3.62,w-.6,.25,1.03,bg)
        t.sign(name,tag,*turn(x,y,rot,0,-d*.5-.334),3.76,min(w-.74,9.11),.97,rot,bg,fg)
        for i in (-1,1):
            B(w*.32*i,-d*.5-.19,1.48,1.29,.06,1.31,shade(bg,.75))
            N(w*.32*i,-d*.5-.24,1.46,.97,.044,.71,fg,'Window')
    bays=max(2,round(w/3.9))
    if urban:
        for s in (-1,1):
            B(0,s*(d/2+.04),h*.5+2,w*.92,.11,h-4,glass,'Glass')
        for i in range(bays+1):
            B(w*.91*(i/bays-.5),-d*.5-.09,h*.5+2,.12,.35,h-4,shade(body,1.18),'Metal')
        for i in range(1,stories):
            B(0,0,4.14+(i-1)*level,w+.49,d+.51,.29,shade(body,.84))
        B(w*.23,0,h+1.81,w*.55,d*.76,3.25,edge,'Glass')
        B(w*.23,0,h+3.51,w*.56,d*.77,.16,'8adcff','Neon')
    else:
        for level_no in range(1,stories):
            z=4.12+level*(level_no-.5)
            B(0,0,z-level*.5,w+.29,d+.36,.159,shade(body,.79))
            for i in range(bays):
                span=w*.85/bays
                q=span*(i-(bays-1)*.5)
                B(q,-d*.5-.053,z,span*.74,.135,1.87,edge)
                B(q,-d*.5-.14,z,span*.67,.057,1.59,'fdca8d' if rng.random()<.13 else glass,'Window' if rng.random()<.11 else 'Glass')
                N(q,-d*.5-.19,z,.079,.045,1.65,'b0bac2','Metal')
                N(q,-d*.5-.23,z+.97,span*.87,.57,.12,wall_lip(body))
                if i==0 or i==bays-1:
                    N(q,-d*.5-.3,z-1.07,1.016,.53,.52,'d9dbd6')
                    N(q,-d*.5-.59,z-1.07,.91,.066,.4,'445365')
                    for k in range(4):N(q,-d*.5-.63,z-1.2+.086*k,.89,.04,.023,'afb8ba')
            if level_no%2:
                N(0,-d*.5-.59,z-1.48,w*.94,1.43,.17,shade(roof,1.1))
                for high in (-1.04,-.41):
                    N(0,-d*.5-1.22,z+high,w*.94,.07,.079,edge,'Metal')
                for k in range(bays+1):
                    N((k/bays-.5)*w*.94,-d*.5-1.22,z-.97,.058,.061,1.05,edge,'Metal')
        # Raised, vented rain roof on selected Davao buildings.
        if stories<4:
            for side in (-1,1):
                B(0,d*.25*side,h+.73,w+.62,d*.56,.16,edge,'Metal',pitch=-side*.23)
    m.produce()
    n.produce()

def wall_lip(body):
    return shade(body,1.14)

def edge_blocks(t,urban=False):
    # A varied second ring closes distant sight lines. Alleys through to
    # the public side of the junction remain open.
    s=t.span
    for side in (-1,1):
        for p in (-1,1):
            for i in range(2):
                width=t.rng.uniform(14,18)
                h=t.rng.randint(5,15) if urban else t.rng.randint(2,6)
                block(t,p*(20+i*21),side*(s+16),width,14,h,0 if side==1 else pi,urban=urban,near=False)
                block(t,p*(s+16),side*(20+i*21),width,14,h,pi*.5 if p<0 else -pi*.5,urban=urban,near=False)
            block(t,p*(s+18),side*(s+18),21,21,t.rng.randint(8,18) if urban else t.rng.randint(3,6),urban=urban,near=False)
    # Distant skyline derived from the local OSM height and footprint data.
    data=json.loads((ROOT/'maps'/f'{t.city}.json').read_text())
    m=t.mesh('Distant urban context','skyline')
    for height,p in data['blocks']:
        ox,oy=t.data['reference']['at']
        x=(np.mean(p[::2])-ox)*data['scale'];y=(np.mean(p[1::2])-oy)*data['scale']
        x,y=turn(0,0,t.data['reference']['angle']-pi/2,x,y)
        if max(abs(x),abs(y))<107 or hypot(x,y)>282:continue
        width=min(43,(max(p[::2])-min(p[::2]))*data['scale'])
        depth=min(43,(max(p[1::2])-min(p[1::2]))*data['scale'])
        if width<3 or depth<3:continue
        h=height*data['scale']
        tint=t.rng.choice(['657488','697c90','968f93','a3a8b4','b5a6a1'])
        if h<17:
            m.box(x,y,h*.5,width,depth,h,tint,'CityWall')
            continue
        # Surface bands on towers in the distant urban context. Group the
        # lit floors and weather strips together for an inexpensive silhouette.
        m.box(x,y,h*.5,width,depth,h,t.rng.choice(['49596d','4d6171','5d7481']),'Curtain')
        m.box(x+width*.087,y,h+1.25,width*.68,depth*.7,2.51,tint)
        m.box(x,y,h,width+.98,depth+.98,.581,'c9c6bb')
        for k in range(1,int(h/4.05)):
            elevation=k*4.05
            m.box(x,y,elevation,width+.48,depth+.48,.497 if k%3==0 else .271,tint)
            if k%6==0:
                m.box(x,y,elevation+.48,width+.37,depth+.37,.19,'93c6ec','Light')
            for axis in (0,1):
                if t.rng.random()>.5:continue
                span=width if not axis else depth
                q=span*t.rng.uniform(-.29,.29)
                w=.221*span
                if not axis:
                    m.box(x+q,y+(-.5*depth-.07 if y>0 else .5*depth+.07),elevation-1.77,w,.15,1.65,'ffd39e','Window')
                else:
                    m.box(x+(-.5*width-.07 if x>0 else .5*width+.07),y+q,elevation-1.77,.15,w,1.65,'a5c7da','Window')
        # Individual external piers. A continuous cross-wall here would
        # screen the glazing, particularly on approach from the south.
        count=4+int(x+y)%4
        for k in range(count+1):
            q=k/count-.5
            breadth=.53 if k in (0,count) else .181
            # Don't span the footprint. At q=±0.5 that closes an entire
            # elevation. Each separate pier projects 34 cm off one wall.
            for side in (-1,1):
                m.box(x+q*(width-.41),y+side*(depth*.5+.105),h*.5,breadth,.47,h,tint)
                m.box(x+side*(width*.5+.105),y+q*(depth-.41),h*.5,.47,breadth,h,tint)
        if h>38:
            # Offset roof plant and screened cooling decks give the skyline
            # a reading of scale even with near facade layers culled.
            for k in range(3):
                m.box(x+(.24*k-.18)*width,y,h+3.11,width*.158,depth*.43,1.19,'6b7783','Metal')
            for k in range(5):
                m.box(x+.037*width,y,h+2.72+k*.383,width*.82,depth*.74,.15,'949ca0','Metal')
            m.box(x-width*.31,y,h+4,.23,.23,8,'697b8e','Metal')
            m.box(x-width*.31,y,h+8,.32,.32,.46,'ff6346','Light')
    m.produce()

