"""A fictional Davao gulf inlet. All geometry is original or linked from our own district."""
from cycles5 import *
from math import sin,cos,pi,exp
import random
from mathutils import noise
rng=random.Random(917)

def material(name,c,rough=.47):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*c,1)
    p.inputs['Roughness'].default_value=rough
    return m

def mesh(name,verts,faces,mat):
    geo=bpy.data.meshes.new(name)
    geo.from_pydata(verts,[],faces)
    geo.update()
    o=bpy.data.objects.new(name,geo)
    bpy.context.scene.collection.objects.link(o)
    geo.materials.append(mat)
    return o

def box(name,pt,dims,m):
    x,y,z=[a/2 for a in dims]
    o=mesh(name,[(i*x,j*y,k*z) for k in (-1,1) for j in (-1,1) for i in (-1,1)],
        [(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],m)
    o.location=pt
    return o

def rod(a,b,r,m):
    v=Vector(b)-Vector(a)
    bpy.ops.mesh.primitive_cylinder_add(vertices=12,depth=v.length,radius=r,location=Vector(a)+v*.5)
    o=bpy.context.object
    o.rotation_euler=v.to_track_quat('Z','Y').to_euler()
    o.data.materials.append(m)
    return o

def sea_material():
    m=material('Gulf • salt water • 1.333',(.922,.986,1),.034)
    t=m.node_tree
    n=t.nodes.new
    link=t.links.new
    p=t.nodes.get('Principled BSDF')
    p.inputs['IOR'].default_value=1.333
    p.inputs['Transmission Weight'].default_value=1
    coord=n('ShaderNodeTexCoord')
    coord.location=(-1200,240)
    last=None
    for k,(scale,strength,dist) in enumerate([(4.6,.31,.034),(35,.26,.0043)]):
        tex=n('ShaderNodeTexNoise')
        tex.noise_dimensions='4D'
        tex.inputs['Scale'].default_value=scale
        tex.inputs['Detail'].default_value=3.5
        tex.inputs['W'].driver_add('default_value').driver.expression='frame * '+str(.009+k*.007)
        link(coord.outputs['Object'],tex.inputs[0])
        bump=n('ShaderNodeBump')
        bump.inputs['Strength'].default_value=strength
        bump.inputs['Distance'].default_value=dist
        link(tex.outputs[0],bump.inputs['Height'])
        if last:link(last,bump.inputs['Normal'])
        last=bump.outputs[0]
        bump.location=(-690+k*260,180)
        tex.location=(-970+k*260,-130)
    link(last,p.inputs['Normal'])
    attr=n('ShaderNodeAttribute')
    attr.attribute_name='Crests'
    attr.location=(-920,630)
    foam=n('ShaderNodeValToRGB')
    foam.location=(-670,640)
    ramp=foam.color_ramp
    ramp.elements[0].position=.26
    ramp.elements[1].position=.66
    link(attr.outputs['Fac'],foam.inputs[0])
    white=n('ShaderNodeBsdfDiffuse')
    white.inputs[0].default_value=(.73,.85,.84,1)
    white.location=(-80,540)
    link(last,white.inputs['Normal'])
    mix=n('ShaderNodeMixShader');mix.location=(270,320)
    link(foam.outputs[0],mix.inputs[0]);link(p.outputs[0],mix.inputs[1]);link(white.outputs[0],mix.inputs[2])
    output=t.nodes.get('Material Output');output.location=(620,210)
    link(mix.outputs[0],output.inputs[0])
    vol=n('ShaderNodeVolumeAbsorption')
    vol.inputs[0].default_value=(.12,.785,.878,1)
    vol.inputs[1].default_value=.27
    vol.location=(230,-240)
    link(vol.outputs[0],output.inputs['Volume'])
    return m

def ocean(scene):
    water=sea_material()
    obj=mesh('Mindanao • animated swell',[(-1,-1,0),(1,-1,0),(1,1,0),(-1,1,0)],[(0,1,2,3)],water)
    obj.location=(0,28,0)
    mod=obj.modifiers.new('Monsoon • spectral ocean','OCEAN')
    mod.geometry_mode='GENERATE'
    mod.resolution=21;mod.viewport_resolution=11
    mod.spatial_size=66
    mod.repeat_x=2;mod.repeat_y=2
    mod.wind_velocity=8.2;mod.damping=.67
    mod.wave_scale=.69;mod.choppiness=1.13
    mod.wave_direction=.74;mod.wave_alignment=.33
    mod.random_seed=981
    mod.use_normals=True;mod.use_foam=True;mod.foam_layer_name='Crests'
    mod.foam_coverage=.07
    mod.driver_add('time').driver.expression='2.75+frame/24'
    # Smooth generated facets without destroying the editable ocean.
    g=bpy.data.node_groups.new('Water • crest smoothing','GeometryNodeTree')
    for io in ('INPUT','OUTPUT'):g.interface.new_socket(name='Geometry',in_out=io,socket_type='NodeSocketGeometry')
    src=g.nodes.new('NodeGroupInput');dst=g.nodes.new('NodeGroupOutput')
    smooth=g.nodes.new('GeometryNodeSetShadeSmooth')
    src.location=(-230,0);dst.location=(230,0)
    g.links.new(src.outputs[0],smooth.inputs[0]);g.links.new(smooth.outputs[0],dst.inputs[0])
    obj.modifiers.new('Water surface','NODES').node_group=g
    far=box('Deep channel',(0,595,-1.01),(1800,1016,1.53),water)
    box('Submerged sandbar',(0,0,-6.4),(2500,2500,1),material('Coral sand',(.52,.463,.314)))
    return obj

def mountains():
    for layer in range(3):
        verts=[];faces=[]
        shade=[(.162,.223,.24),(.244,.292,.32),(.32,.368,.416)][layer]
        for j in range(22):
            for i in range(341):
                x=(i-170)*6
                y=230+layer*198+j*5
                a=x/y
                height=(22+layer*27)*(exp(-((a-.52)/.235)**2)+1.53*exp(-((a+.54)/.29)**2))
                h=height*sin(j*pi/22)**.58+noise.fractal(Vector((x*.018,y*.021,layer*13)),1,2,6)*(.14*height+3)
                verts.append((x,y,h-2))
                f=len(verts)-1
                if j and i:faces.append((f-342,f-341,f,f-1))
        mesh('Distant volcanic ridge',verts,faces,material('Haze '+str(layer),shade))

def banca(scene):
    start=set(scene.objects)
    white=material('Pearl hull',(.805,.706,.49))
    wood=material('Bamboo',(.34,.17,.056))
    navy=material('Visayan blue',(.013,.117,.159))
    sun=material('Sunset canvas',(.769,.145,.022))
    verts=[];faces=[]
    for i in range(51):
        t=i/25-1
        shape=1-abs(t)**2.7
        for k,(y,z) in enumerate([(-.58,.56),(-.46,.11),(-.1,-.26),(.1,-.26),(.46,.11),(.58,.56)]):
            verts.append((3.4*t,y*shape,z+.49*abs(t)**4))
            v=len(verts)-1
            if k and i:faces.append((v-7,v-1,v,v-6))
    hull=mesh('Bangka • painted hardwood',verts,faces,navy)
    hull.modifiers.new('Planking','SOLIDIFY').thickness=.028
    for s in (-1,1):
        def line(t):return (3.4*t,s*.58*(1-abs(t)**2.7),.58+.49*abs(t)**4)
        for i in range(32):rod(line(i/16-1),line((i+1)/16-1),.041,white)
        rod((-2.5,s*1.78,.09),(2.5,s*1.78,.09),.083,wood)
        for x in (-1.38,1.38):
            rod((x,0,.62),(x,s*1.51,.41),.044,white)
            rod((x,s*1.51,.41),(x,s*1.78,.09),.046,white)
            rod((x,.43*s,.54),(x,s*.61,1.97),.024,navy)
        rod((-1.75,s*.69,1.94),(1.75,s*.69,1.94),.026,white)
    for x in (-1.1,-.3,.5,1.28):
        box('Thwart',(x,0,.43),(.32,.94,.04),wood)
    for j in range(11):
        y=(j-5)*.13
        box('Striped canopy',(0,y,2.06-.23*y*y),(3.5,.135,.028),sun if j%5 else white).rotation_euler.x=-.46*y
    rod((-1.64,0,.48),(-1.64,0,2.81),.025,wood)
    mesh('Pennant',[(-1.64,0,2.79),(-2.28,.13,2.63),(-1.65,0,2.42)],[(0,1,2)],sun)
    boat=bpy.data.objects.new('Bangka • drift',None)
    for o in set(scene.objects)-start:o.parent=boat
    scene.collection.objects.link(boat)
    boat.location=(5.3,19,.06)
    boat.rotation_euler.z=-.62
    for key,index,expression in [('location',2,'.08 + .088*sin(frame*.079)'),('rotation_euler',0,'.045*cos(frame*.062)'),('rotation_euler',1,'.029*sin(frame*.066)')]:
        boat.driver_add(key,index).driver.expression=expression

def inlet(scene):
    tropical(scene,5.4,1.5,.091)
    clouds(scene.world)
    coast(scene)
    ocean(scene)
    mountains()
    banca(scene)
    camera(scene,(0,0,1.52),(0,15,1.33),32,14,9)
    return scene
def coast(scene):
    with bpy.data.libraries.load(str(ROOT/'blender/davao/davao_master.blend')) as (a,b):
        b.objects=[n for n in a.objects if n in ('Residence block','LIKHA block','AGOS block','VOLT POST block','AYOS block','TIBAY block','HAPAG block','KILOMETRO block')]
    objs={o.name.split('.')[0]:o for o in b.objects}
    with bpy.data.libraries.load(str(ROOT/'blender/shared/city_kit.blend')) as (a,b):
        b.objects=['Palm','RainTree']
    objs.update({o.name:o for o in b.objects})
    blocks=[n for n in objs if 'block' in n]
    def instance(n,pt,yaw,scale):
        o=bpy.data.objects.new(n,objs[n].data)
        scene.collection.objects.link(o)
        o.location=pt;o.rotation_euler.z=yaw;o.scale=(scale,)*3
    stone=material('Basalt revetment',(.083,.067,.058),.74)
    cap=material('Promenade concrete',(.45,.349,.231))
    for i in range(30):
        x=-25-i*4.4
        y=102+i*1.4
        box('Seawall',(x,y,-1.8),(4.47,36,6.25),stone)
        box('Promenade',(x,y-16,1.27),(4.47,4.4,.28),cap)
        instance('Palm' if i%3 else 'RainTree',(x,y-16.5,1.3),rng.random()*6,.65+rng.random()*.73)
        if i%3==1:instance(rng.choice(blocks),(x-10,y+3,1.22),.28,rng.uniform(.61,1.09))
        if i%4==1:instance(rng.choice(blocks),(x-34,y+35,.8),.26,rng.uniform(1.12,2.04))

    # A sloping boulder apron breaks the otherwise straight sea wall.
    for i in range(110):
        a=rng.uniform(0,1.8)
        x=-24-i*.44+cos(a)*rng.uniform(0,3.5)
        y=84+i*.14-rng.uniform(0,3.1)+sin(a)*2.1
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=1,location=(x,y,-.09))
        b=bpy.context.object
        b.scale=(rng.uniform(1,3),rng.uniform(.7,2),rng.uniform(.7,2.2))
        b.rotation_euler.z=a*3;b.data.materials.append(stone)
    for i in range(6):
        instance('Palm',(-24-i*1.65,88+rng.random()*3,1.2),rng.random()*6,.91+rng.random()*.69)
    wood=material('Weathered timber' ,(.112,.064,.032))
    rope=material('Abaca',(.42,.29,.17))
    for i in range(53):
        x=-15.3+i*.234
        box('Jetty • slats',(x,12,.71+rng.random()*.02),(.219,1.84,.14),wood)
        if i%10==2:
            for s in (-1,1):
                rod((x,12+s*.86,-1.75),(x,12+s*.86,1+rng.random()*.26),.115,wood)
                for k in range(6):rod((x,12+s*.86,.793+.028*k),(x,12+s*.86,.818+.028*k),.135,rope)
    for i in range(6):
        instance('Palm',(-7.9-i*.83,11.7+i*1.3,.3),rng.random()*6,.77+rng.random()*.54)

def clouds(world):
    t=world.node_tree
    nodes=t.nodes
    new=nodes.new
    link=t.links.new
    sky=next(n for n in nodes if n.type=='TEX_SKY')
    coord=new('ShaderNodeTexCoord')
    sep=new('ShaderNodeSeparateXYZ')
    link(coord.outputs['Generated'],sep.inputs[0])
    add=new('ShaderNodeMath');add.operation='MAXIMUM';add.inputs[1].default_value=.12
    link(sep.outputs[2],add.inputs[0])
    div=new('ShaderNodeVectorMath');div.operation='DIVIDE'
    link(coord.outputs['Generated'],div.inputs[0]);link(add.outputs[0],div.inputs[1])
    tex=new('ShaderNodeTexNoise')
    tex.inputs['Scale'].default_value=1.32;tex.inputs['Detail'].default_value=7
    tex.inputs['Roughness'].default_value=.64;tex.inputs['Distortion'].default_value=.23
    link(div.outputs[0],tex.inputs[0])
    ramp=new('ShaderNodeValToRGB');link(tex.outputs[0],ramp.inputs[0])
    r=ramp.color_ramp;r.interpolation='EASE'
    r.elements[0].position=.52;r.elements[1].position=.675
    r.elements[1].color=(.76,.76,.76,1)
    mix=new('ShaderNodeMixRGB')
    link(ramp.outputs[0],mix.inputs[0]);link(sky.outputs[0],mix.inputs[1])
    mix.inputs[2].default_value=(13.6,7.1,4.2,1)
    link(mix.outputs[0],nodes['Background'].inputs[0])
    for i,node in enumerate([coord,sep,add,div,tex,ramp,mix]):node.location=(-1830+i*249,470)

