"""Street-level Cycles photography of the actual editable city masters."""
from lagoon import material,box,mesh,Vector,camera,tropical,ROOT
from math import sin,cos,pi
import bpy,json,random

DISTRICTS={'wheels':'bgc','botanical':'davao','crossing':'bgc','davao':'davao','market':'davao','bgc':'bgc','rain':'bgc','storm':'bgc','after-rain':'bgc'}

def open_district(name):
    city=DISTRICTS[name]
    path=ROOT/'blender'/city/(city+'_master.blend')
    bpy.ops.wm.open_mainfile(filepath=str(path),load_ui=False,use_scripts=False)

    missing=[o.name for o in bpy.context.scene.objects if o.data and o.data.is_missing]
    if missing:raise RuntimeError('Missing kit parts '+str(missing[:3]))
    bpy.ops.object.make_local(type='ALL')

def signs(scene,city,night):
    data=json.loads((ROOT/'src/world'/(city+'.json')).read_text())
    paint={}
    def finish(rgb,lit):
        if (rgb,lit) not in paint:
            color=tuple((int(rgb[i:i+2],16)/255)**2.2 for i in (0,2,4))
            mat=material('Architectural lettering' if lit else 'Powder coat',color,.28)
            p=mat.node_tree.nodes.get('Principled BSDF')
            if lit:
                p.inputs['Emission Color'].default_value=(*color,1)
                p.inputs['Emission Strength'].default_value=3.8 if night else .39
            paint[rgb,lit]=mat
        return paint[rgb,lit]
    frames=[]
    for title,sub,x,y,z,w,h,angle,bg,fg in data['signs']:
        base=Vector((x,y,z))
        outward=Vector((sin(angle),-cos(angle),0))
        box('Sign plate',base+outward*.012,(w,.033,h),finish(bg,False)).rotation_euler.z=angle
        for line,dz,high in ((title,.11,.44),(sub,-.248,.165)) if sub else ((title,0,.54),):
            curve=bpy.data.curves.new(line,'FONT')
            curve.body=line
            curve.align_x='CENTER'
            curve.align_y='CENTER'
            curve.space_character=1.07
            curve.extrude=.016
            obj=bpy.data.objects.new('Sign • '+line,curve)
            scene.collection.objects.link(obj)
            obj.rotation_euler=(pi*.5,0,angle)
            obj.location=base+outward*.034+Vector((0,0,dz*h))
            curve.materials.append(finish(fg,True))
            frames.append((obj,w*.91,high*h))
    bpy.context.view_layer.update()
    for obj,w,h in frames:
        dims=obj.dimensions
        obj.scale=(min(w/max(dims[0],.01),h/max(dims[1],.01)),)*3

def wet_asphalt():
    mat=bpy.data.materials['Asphalt']
    n=mat.node_tree.nodes
    link=mat.node_tree.links.new
    p=n.get('Principled BSDF')
    p.inputs['Coat Weight'].default_value=.96
    p.inputs['Coat IOR'].default_value=1.333
    tex=n.new('ShaderNodeTexNoise')
    tex.location=(-850,-1050)
    tex.inputs['Scale'].default_value=.51
    tex.inputs['Detail'].default_value=5
    tex.inputs['Distortion'].default_value=.28
    q=n.new('ShaderNodeTexCoord')
    q.location=(-1080,-1050)
    link(q.outputs['Object'],tex.inputs[0])
    ramp=n.new('ShaderNodeValToRGB')
    ramp.location=(-580,-1050)
    a,b=ramp.color_ramp.elements
    a.position=.412;a.color=(.025,.025,.025,1)
    b.position=.632;b.color=(.35,.35,.35,1)
    link(tex.outputs[0],ramp.inputs[0])
    link(ramp.outputs[0],p.inputs['Coat Roughness'])
    # The coat follows the waterline, not the dry-asphalt aggregate.
    bump=n.new('ShaderNodeBump')
    bump.location=(-227,-1050)
    bump.inputs['Strength'].default_value=.17
    bump.inputs['Distance'].default_value=.058
    link(tex.outputs[0],bump.inputs['Height'])
    link(bump.outputs[0],p.inputs['Coat Normal'])

def shower(scene,eye,strong):
    rnd=random.Random(37)
    pts=[];polys=[]
    for _ in range(11500 if strong else 6900):
        x,y,z=(eye.x+rnd.uniform(-20,20),eye.y+rnd.uniform(-12,27),rnd.uniform(.19,14))
        if abs(x)>10 and abs(y)>10:continue
        r=rnd.uniform(.0006,.0027)
        d=rnd.uniform(.031,.097)
        i=len(pts)
        pts.extend([(x-r,y,z),(x+r,y,z),(x+r+d*.23,y,z+d),(x-r+d*.23,y,z+d)])
        polys.append((i,i+1,i+2,i+3))
    water=material('Driven rain',(.39,.58,.71),.048)
    p=water.node_tree.nodes.get('Principled BSDF')
    p.inputs['Transmission Weight'].default_value=.79
    p.inputs['IOR'].default_value=1.333
    obj=mesh('Lit droplets',pts,polys,water)
    obj.visible_shadow=False
    obj.driver_add('location',2).driver.expression='-(frame*.25)%2'
    # Attenuation is contained to a volume. Avoid infinite world scattering.
    fog=bpy.data.materials.new('Coastal mist')
    fog.use_nodes=True
    tree=fog.node_tree
    tree.nodes.remove(tree.nodes.get('Principled BSDF'))
    haze=tree.nodes.new('ShaderNodeVolumeScatter')
    haze.inputs['Density'].default_value=.0037 if strong else .0018
    haze.inputs['Anisotropy'].default_value=.57
    tree.links.new(haze.outputs[0],tree.nodes.get('Material Output').inputs['Volume'])
    box('Tropical air',(0,0,42),(196,196,102),fog)

def garage_light(scene):
    # The parking bay is shaded by the tower. Use broad rectangular sources
    # for reflected skylight at the apron and overhead lighting at the curb.
    for name,pos,aim,watts,width,height,colour in [
        ('Open sky',(31.9,28.35,5.8),(37.5,31.,.79),1720,7.3,3.4,(.82,.91,1.)),
        ('Canopy strip',(40.12,27.04,4.88),(37.6,31.,.88),1480,7.7,1.36,(1.,.92,.81)),
        ('Store wash',(38.48,34.9,3.6),(37.6,31.,.88),820,7.2,.95,(.88,.95,1.))]:
        data=bpy.data.lights.new(name,'AREA')
        data.energy=watts
        data.shape='RECTANGLE'
        data.size=width
        data.size_y=height
        data.color=colour
        o=bpy.data.objects.new(name,data)
        scene.collection.objects.link(o)
        o.location=pos
        o.rotation_euler=(Vector(aim)-Vector(pos)).to_track_quat('-Z','Y').to_euler()

def street(scene,name):
    city=DISTRICTS[name]
    wet=name in ('rain','after-rain','storm','crossing')
    day=not wet
    if day:
        tropical(scene,33,139,.056)
    else:
        world=scene.world
        node=world.node_tree.nodes.get('Background')
        for link in list(node.inputs[0].links):world.node_tree.links.remove(link)
        node.inputs[0].default_value=(.135,.227,.451,1)
        node.inputs[1].default_value=.49 if name=='storm' else .29
        wet_asphalt()
    for lamp in bpy.data.lights:
        if lamp.type=='SUN':
            if wet:
                lamp.color=(.55,.74,1)
                lamp.angle=.16
                lamp.energy=.37
        elif lamp.get('exterior'):lamp.energy*=.07 if day else 1.58
    for mat in bpy.data.materials:
        if not mat.use_nodes:continue
        p=mat.node_tree.nodes.get('Principled BSDF')
        if p is None:continue
        key=mat.name.split('.')[0]
        if wet and key in ('Metal','Paint','Bark','Leaves','Rubber','Enamel','AutoGlass'):
            p.inputs['Coat Weight'].default_value=.59 if key in ('Bark','Leaves','Rubber') else .93
            p.inputs['Coat Roughness'].default_value=.14 if key in ('Bark','Leaves','Rubber') else .047
        if key in ('Neon','Light','Window'):p.inputs['Emission Strength'].default_value=1.08 if day else 4.3
        if key in ('Curtain','CityWall'):p.inputs['Emission Strength'].default_value=.029 if day else 1.03
    signs(scene,city,wet)
    scene.view_settings.exposure=.35 if day else .61
    if name=='wheels':
        garage_light(scene)
        scene.view_settings.exposure=.41
    pos,target,lens={
      'botanical':((23.94,5.056,1.08),(27.991,11.12,2.13),29),
      'wheels':((33.41,26.51,1.03),(38.7,31.43,1.21),36),
      'crossing':((4.53,1.51,4.52),(1.533,7.32,5.26),37),
      'davao':((-3.27,-6.01,1.68),(21,13.2,5.96),22),
      'market':((17.8,-5.89,1.85),(31,12,6.59),23),
      'bgc':((3.67,-22,1.77),(-17.72,22.16,12.56),23),
      'rain':((-9.1,-5.22,1.21),(-22.6,12.98,4.82),23),
      'storm':((-3.6,-17.9,1.89),(1.45,6,5.2),21),
      'after-rain':((2.43,-20.8,.91),(-17.72,22.16,9.25),22)
    }[name]
    cam=camera(scene,pos,target,lens,6.43 if name in ("wheels","botanical","crossing") else 19,7.1)
    if name in ('rain','storm'):shower(scene,cam.location,name=='storm')
