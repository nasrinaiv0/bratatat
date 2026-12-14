"""Headless authoring library. One Blender unit is one metre. X east, Y north, Z up."""
from math import sin, cos, pi, sqrt, atan2, hypot
from pathlib import Path
from functools import lru_cache
import numpy as np
import bpy
from mathutils import Vector, Matrix

ROOT = Path(__file__).resolve().parents[2]
PUBLISH = ROOT / ".world-build"
SOURCE = ROOT / "blender"

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1
    from compute import configure
    configure(scene)
    scene.cycles.samples = 8
    scene.render.resolution_x, scene.render.resolution_y = 1280, 720
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.film_transparent = False
    scene.world = bpy.data.worlds.new('Humid tropical sky')
    scene.world.use_nodes = True
    sky = scene.world.node_tree.nodes.new('ShaderNodeTexSky')
    if bpy.app.version>=(5,0,0):
        sky.sky_type='MULTIPLE_SCATTERING'
        sky.aerosol_density=1.81
    else:
        sky.sky_type='NISHITA'
        sky.dust_density=2.6
    sky.sun_disc=False
    sky.sun_elevation,sky.sun_rotation,sky.air_density=.55,-.72,1.15
    bg = scene.world.node_tree.nodes['Background']
    bg.inputs['Strength'].default_value = .08
    scene.world.node_tree.links.new(sky.outputs[0], bg.inputs[0])
    bpy.context.preferences.filepaths.save_version = 0
    material.cache_clear()

def collection(name):
    c = bpy.data.collections.get(name)
    if c is None:
        c = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(c)
    return c

def pixels(name, rgb, noncolor=False):
    h, w, _ = rgb.shape
    image = bpy.data.images.new(name, w, h, alpha=False)
    if noncolor: image.colorspace_settings.name = 'Non-Color'
    rgba = np.concatenate([np.clip(rgb,0,1), np.ones((h,w,1))], axis=2)
    image.pixels.foreach_set(np.asarray(rgba,dtype=np.float32).ravel())
    image.pack()
    return image

def surface_maps(mat,stone=False):
    """Bake tileable fine asphalt and aggregate normal, roughness and occlusion."""
    rng = np.random.default_rng(1066)
    N = 256
    grit = rng.normal(.5,.12,(N,N))
    def periodic(period):
        n = rng.uniform(-1,1,(period,period))
        y,x = np.mgrid[0:N,0:N]*period/N
        a,b = np.floor(y).astype(int),np.floor(x).astype(int)
        y-=a
        x-=b
        y=y*y*(3-2*y)
        x=x*x*(3-2*x)
        return ((1-x)*n[a,b]+x*n[a,(b+1)%period])*(1-y)+((1-x)*n[(a+1)%period,b]+x*n[(a+1)%period,(b+1)%period])*y
    pattern = periodic(8)*.14+periodic(21)*.073+periodic(4)*.06
    height = grit + pattern
    rgb = (.59+.39*grit+pattern)[:,:,None]*np.array([1.,.99,.98])
    norm = np.dstack([np.roll(height,1,1)-height, np.roll(height,1,0)-height, np.full_like(grit,.72)])
    norm = .5+.5*norm/np.linalg.norm(norm,axis=2)[:,:,None]
    orm = np.dstack([.83+grit*.24, .56+.36*grit+pattern, np.full_like(grit,.045)])
    if stone:
        # Three scales of non-directional aggregate, soft casting stains,
        # micro-pits and break-up of the gloss across the concrete surface.
        micropore=np.minimum(0,(grit-.297)*.89)
        broad=periodic(6)*.041+periodic(2)*.038
        grain=periodic(54)*.026+micropore
        rgb=(.876+broad+grain+(grit-.50)*.177)[:,:,None]*np.array([1.,.995,.986])
        depth=micropore+grain+grit*.37
        Nn=np.dstack([np.roll(depth,1,1)-depth,np.roll(depth,1,0)-depth,np.full_like(grit,.53)])
        norm=.5+.5*Nn/np.linalg.norm(Nn,axis=2)[:,:,None]
        orm=np.dstack([.949+grain,.77+broad*1.21+grain*2,np.full_like(grit,.008)])
    nodes,links = mat.node_tree.nodes,mat.node_tree.links
    p = nodes.get('Principled BSDF')
    def sample(name, data, linear):
        tex = nodes.new('ShaderNodeTexImage')
        tex.image = pixels(name.replace('Pavement','Concrete') if stone else name,data,linear)
        return tex.outputs['Color']
    mul=nodes.new('ShaderNodeMixRGB')
    mul.blend_type='MULTIPLY'
    mul.inputs[0].default_value=1
    links.new(next(n for n in nodes if n.type=='VERTEX_COLOR').outputs[0],mul.inputs[1])
    links.new(sample('Pavement albedo',rgb,False),mul.inputs[2])
    links.new(mul.outputs[0],p.inputs['Base Color'])
    tangent = nodes.new("ShaderNodeNormalMap")
    tangent.inputs['Strength'].default_value=.74
    links.new(sample('Aggregate tangent normal',norm,True),tangent.inputs['Color'])
    links.new(tangent.outputs[0],p.inputs['Normal'])
    packed = sample('Pavement AO rough metal',orm,True)
    separate = nodes.new('ShaderNodeSeparateColor')
    links.new(packed,separate.inputs[0])
    links.new(separate.outputs[1],p.inputs['Roughness'])
    links.new(separate.outputs[2],p.inputs['Metallic'])
    # glTF material output group is understood by the bundled exporter.
    group=bpy.data.node_groups.new('glTF Material Output','ShaderNodeTree')
    group.interface.new_socket(name='Occlusion',in_out='INPUT',socket_type='NodeSocketFloat')
    node=nodes.new('ShaderNodeGroup')
    node.node_tree=group
    links.new(separate.outputs[0],node.inputs[0])

@lru_cache(maxsize=None)
def material(key):
    mat=bpy.data.materials.new(key)
    mat.use_nodes=True
    p=mat.node_tree.nodes.get('Principled BSDF')
    p.inputs['Roughness'].default_value={'CityWall':.682,'Showroom':.067,'Curtain':.124,'Glass':.17,'Metal':.34,'Water':.09,'Enamel':.37}.get(key,.78)
    p.inputs['Metallic'].default_value={'Curtain':.61,'Glass':.54,'Metal':.73,'Water':.18,'Enamel':.29}.get(key,.04)
    color=mat.node_tree.nodes.new('ShaderNodeVertexColor')
    color.layer_name='Tint'
    mat.node_tree.links.new(color.outputs[0],p.inputs['Base Color'])
    if key in ('AutoGlass','Rubber','Paint','Lens','Bark','Leaves'):
        rough,metal={'Paint':(.248,.47),'Rubber':(.753,.012),'AutoGlass':(.093,.43),'Lens':(.175,.32),
                     'Bark':(.814,0),'Leaves':(.472,.008)}[key]
        p.inputs['Metallic'].default_value=metal
        p.inputs['Roughness'].default_value=rough
        if key in ('Paint','Lens','AutoGlass'):
            p.inputs['Coat Weight'].default_value=.81
            p.inputs['Coat Roughness'].default_value=.092
        if key=='Leaves':
            p.inputs['Subsurface Weight'].default_value=.132
            p.inputs['Subsurface Scale'].default_value=.0016
        if key=='AutoGlass':
            p.inputs['Transmission Weight'].default_value=.255
            p.inputs['IOR'].default_value=1.51
    if key=='Showroom':
        p.inputs['IOR'].default_value=1.49
        p.inputs['Transmission Weight'].default_value=.88
    if key in ('Light','Window','Neon'):
        mat.node_tree.links.new(color.outputs[0],p.inputs['Emission Color'])
        p.inputs['Emission Strength'].default_value=1.3
    if key in ('Asphalt','RoughCast'):surface_maps(mat,key=='RoughCast')
    return mat

@lru_cache(maxsize=4096)
def srgb(c):
    if isinstance(c,tuple):return c
    return tuple(int(c[i:i+2],16)/255 for i in (0,2,4))+(1.,)

def shade(c,v):
    r,g,b,a=srgb(c)
    return (min(1.,r*v),min(1.,g*v),min(1.,b*v),a)

class Mesh:
    """Batch rigid panels with local UV projections and baked cavity tints."""
    def __init__(self,name,layer,origin=(0,0,0),angle=0):
        self.name,self.layer,self.origin,self.angle=name,layer,origin,angle
        self.verts,self.faces,self.colors,self.uv,self.types,self.keys=[],[],[],[],[],[]

    def face(self,pts,c,mat='Stone',uv=None):
        i=len(self.verts)
        self.verts.extend(pts)
        self.faces.append(tuple(range(i,i+len(pts))))
        self.colors.extend([srgb(c)]*len(pts))
        if mat not in self.keys:self.keys.append(mat)
        self.types.append(self.keys.index(mat))
        if uv is not None:self.uv.extend(uv)
        else:
            ax=(2,0,1)
            a,b,d=map(Vector,pts[:3])
            normal=(b-a).cross(d-a)
            side=max(range(3),key=lambda i:abs(normal[i]))
            u,v=sorted(set(ax)-{side})
            self.uv.extend([(p[u]/3,p[v]/3) for p in pts])

    def box(self,x,y,z,w,d,h,c,mat='Stone',rot=0,pitch=0,roll=0):
        a,b,q=w*.5,d*.5,h*.5
        points=[(-a,-b,-q),(a,-b,-q),(a,b,-q),(-a,b,-q),(-a,-b,q),(a,-b,q),(a,b,q),(-a,b,q)]
        if rot or pitch or roll:
            matrix=Matrix.Rotation(rot,3,'Z') @ Matrix.Rotation(pitch,3,'X') @ Matrix.Rotation(roll,3,'Y')
            points=[matrix@Vector(v) for v in points]
        points=[(x+i,y+j,z+k) for i,j,k in points]
        for f,val in (((3,2,1,0),.72),((4,5,6,7),1.03),((0,1,5,4),.98),((1,2,6,5),.96),((2,3,7,6),.97),((3,0,4,7),.95)):
            self.face([points[i] for i in f],shade(c,val),mat)

    def slab(self,x,y,z,w,d,c,mat='Stone',rot=0):
        cs,sn=cos(rot),sin(rot)
        self.face([(x+a*w*cs-b*d*sn,y+a*w*sn+b*d*cs,z) for a,b in [(-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5)]],c,mat)

    def tube(self,start,end,r,c,mat='Metal',n=8,r2=None):
        a,b=Vector(start),Vector(end)
        normal=(b-a).normalized()
        tangent=normal.cross(Vector((0,0,1)) if abs(normal.z)<.9 else Vector((1,0,0))).normalized()
        bitangent=normal.cross(tangent)
        ring=[cos(i*2*pi/n)*tangent+sin(i*2*pi/n)*bitangent for i in range(n)]
        s=[tuple(a+v*r) for v in ring]
        e=[tuple(b+v*(r if r2 is None else r2)) for v in ring]
        self.face(s[::-1],c,mat)
        self.face(e,c,mat)
        for i in range(n):self.face([s[i-1],s[i],e[i],e[i-1]],c,mat)

    def produce(self):
        if not self.verts:return
        geo=bpy.data.meshes.new(self.name)
        geo.from_pydata(self.verts,[],self.faces)
        for k in self.keys:geo.materials.append(material(k))
        geo.polygons.foreach_set('material_index',np.asarray(self.types,dtype=np.int32))
        colors=geo.color_attributes.new('Tint','BYTE_COLOR','CORNER')
        colors.data.foreach_set('color_srgb',np.array(self.colors,dtype=np.float32).ravel())
        geo.color_attributes.active_color=colors
        geo.uv_layers.new(name="UVMap")
        geo.uv_layers.active.data.foreach_set('uv',np.array(self.uv,dtype=np.float32).ravel())
        if self.layer in ('vehicles','plants','marquee') and not self.name.endswith('Low'):
            # Weld coincident corners for continuous normals across the loft.
            # Keep material breaks and sharp panel edges, UVs and tint per loop.
            import bmesh
            bm=bmesh.new()
            bm.from_mesh(geo)
            bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.00004)
            for face in bm.faces:
                face.smooth=self.keys[face.material_index] in ('Paint','Rubber','Metal','Bark','AutoGlass')
            for edge in bm.edges:
                edge.smooth=(edge.is_manifold and edge.calc_face_angle(pi)<.76 and
                    edge.link_faces[0].material_index==edge.link_faces[1].material_index)
            bm.to_mesh(geo)
            bm.free()
        geo.update()
        obj=bpy.data.objects.new(self.name,geo)
        obj.location=self.origin
        obj.rotation_euler.z=self.angle
        collection(self.layer).objects.link(obj)
        return obj

def export(folder,layer,stem=None):
    folder.mkdir(parents=True,exist_ok=True)
    target=folder/((stem or layer)+'.glb')
    bpy.ops.object.select_all(action='DESELECT')
    for obj in collection(layer).objects:obj.select_set(True)
    if not bpy.context.selected_objects:raise ValueError(layer+' is empty')
    bpy.ops.export_scene.gltf(filepath=str(target),use_selection=True,export_format='GLB',export_yup=True,
                              export_apply=True,export_animations=False,export_cameras=False,export_lights=False,
                              export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_tangents=False,
                              export_materials='EXPORT',export_extras=True,export_texcoords=True,export_image_format='AUTO')
    print('EXPORTED',target,target.stat().st_size)

def save_master(directory,name,at=(0,-32,3.1),target=(0,0,3.8)):
    scene=bpy.context.scene
    sun=bpy.data.lights.new('Sun',type='SUN')
    sun.energy=2.55
    sun.angle=.00925
    key=bpy.data.objects.new('Sun',sun)
    collection('Lighting').objects.link(key)
    key.rotation_euler=(-Vector((sin(.72)*cos(.55),cos(.72)*cos(.55),sin(.55)))).to_track_quat('-Z','Y').to_euler()
    camera=bpy.data.objects.new('Street view',bpy.data.cameras.new('Street lens'))
    collection('Lighting').objects.link(camera)
    camera.location=at
    camera.rotation_euler=(Vector(target)-Vector(at)).to_track_quat('-Z','Y').to_euler()
    camera.data.lens=24
    scene.camera=camera
    directory.mkdir(exist_ok=True,parents=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(directory/name),compress=True,relative_remap=False)

