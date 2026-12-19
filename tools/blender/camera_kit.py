"""Build the original Halo and live power cartridge. No downloaded geometry.
blender -b -noaudio --factory-startup -t 4 -P tools/blender/camera_kit.py
node tools/pack-camera.mjs
"""
import bpy
import bmesh
import math
from pathlib import Path
from mathutils import Vector

out=Path('artifacts').resolve()
out.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=320
scene.cycles.use_adaptive_sampling=True
scene.cycles.adaptive_threshold=.018
scene.cycles.use_denoising=False
scene.render.bake.target='VERTEX_COLORS'
scene.render.bake.use_clear=True
scene.render.resolution_x,scene.render.resolution_y=1120,710
scene.render.resolution_percentage=100
scene.world=bpy.data.worlds.new('Studio')
scene.world.color=(.08,.09,.14)
# Material IDs are combined into the same vertex-coloured draw at export.
alloy=(.25,.29,.34)
shell=(.087,.107,.138)
edge=(.37,.43,.51)
dark=(.014,.018,.024)
graphite=(.032,.042,.056)
copper=(.77,.276,.067)
mark=(.73,.74,.74)
ice=(.066,.79,.97)
lime=(.57,.97,.117)
parts=[]
def pos(x,y,z):
    # Author in game illustration units with +Y up and +Z towards the viewer.
    return Vector((x,-z,y))
def join_piece(piece,color):
    piece['pigment']=color
    parts.append(piece)
def box(x,y,z,w,h,d,c,b=0,theta=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=pos(x,y,z))
    obj=bpy.context.object
    obj.scale=(w,d,h)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if b:
        mod=obj.modifiers.new('Edge highlights','BEVEL')
        mod.width=b
        mod.segments=1
        mod.harden_normals=True
        bpy.ops.object.modifier_apply(modifier=mod.name)
    obj.rotation_euler[1]=-theta
    join_piece(obj,c)
def bolt(x,y,z,r,c):
    bpy.ops.mesh.primitive_cylinder_add(vertices=10,radius=r,depth=1.7,location=pos(x,y,z),
                                      rotation=(math.pi/2,0,0))
    join_piece(bpy.context.object,c)
    box(x,y,z+.94,r*1.22,r*.33,.2,dark,0,.63)
def surround(levels):
    # Each band is an open octagonal frame with a bevelled inner and outer lip.
    for (a,b,d,c),(p,q,h,_) in zip(levels,levels[1:]):
        def ring(x,y,z):
            return [pos(i*x,j*y,z) for i,j in [(-.69,1),(.69,1),(1,.59),(1,-.6),
                        (.71,-1),(-.71,-1),(-1,-.6),(-1,.59)]]
        vertices=ring(a,b,d)+ring(p,q,h)
        faces=[(i,(i+1)%8,(i+1)%8+8,i+8) for i in range(8)]
        mesh=bpy.data.meshes.new('Rim')
        mesh.from_pydata(vertices,[],faces)
        obj=bpy.data.objects.new('Facet',mesh)
        bpy.context.collection.objects.link(obj)
        join_piece(obj,c)
def finish(name,offset):
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:
        col=o.data.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='CORNER')
        for a in col.data:a.color=(*o['pigment'],1)
        del o['pigment']
        o.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]
    bpy.ops.object.join()
    obj=bpy.context.object
    obj.name=name
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    mesh=obj.data
    # Recompute outward normals after joining the individual beveled bands.
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.0001)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    obj.location=pos(offset,0,0)
    parts.clear()
    mat=bpy.data.materials.new(name+' anodized shell')
    mat.use_nodes=True
    bsdf=mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Metallic'].default_value=.62
    bsdf.inputs['Roughness'].default_value=.32
    vertex=mat.node_tree.nodes.new('ShaderNodeVertexColor')
    vertex.layer_name='Pigment'
    mat.node_tree.links.new(vertex.outputs['Color'],bsdf.inputs['Base Color'])
    obj.data.materials.append(mat)
    colors=mesh.color_attributes
    shadow=colors.new(name='Contact',type='FLOAT_COLOR',domain='CORNER')
    colors.active_color=shadow
    bpy.ops.object.bake(type='AO',target='VERTEX_COLORS')
    # Creating/removing a layer can reallocate CustomData in Blender 4.x.
    # Resolve both handles again before touching individual corner values.
    pigment,shadow=colors['Pigment'],colors['Contact']
    # Bake local contact only once. Keep enough room for dynamic key lighting.
    print(name,len(mesh.polygons),'faces, AO',min(v.color[0] for v in shadow.data),
          max(v.color[0] for v in shadow.data),flush=True)
    for i,src in enumerate(shadow.data):
        p=pigment.data[i]
        p.color=(*(v*(.34+.66*src.color[0]) for v in p.color[:3]),1)
    colors.remove(shadow)
    colors.active_color=colors['Pigment']
    return obj

# Halo, an open luminous game visor, with a chamfered central window.
surround([(48,39,-18,shell),(50,41,-15,graphite),(50,41,11,alloy),(47,38,15,shell),
          (44,35,15,edge),(43,34,16,graphite),(40,31,16,ice),(39.2,30.2,16,dark),
          (38,29,14,graphite),(38,29,-15,alloy),(40,31,-18,graphite),(48,39,-18,dark)])
box(0,-45,0,86,24,43,graphite,2.4)
box(0,-55,0,101,14,52,alloy,2.1)
box(0,-60,0,94,8,61,dark,1.5)
box(0,-44,23,48,15,5,dark,1.2)
for i in range(9):
    box((i-4)*4.5,-44,26,2.7,6,1,ice if i<7 else copper)
for s in (-1,1):
    box(48*s,-26,0,15,40,32,graphite,2,s*.29)
    box(53*s,-24,17,7,28,4,copper,1,s*.29)
    box(52*s,2,0,7,32,24,shell,2)
    for j in range(5): box(55*s,j*5-8,2,4,2.2,24,alloy,.3)
    box(41*s,-45,23,12,11,4,shell,1)
    bolt(41*s,-45,26,3,edge)
    bolt(44*s,13,15,2.2,alloy)
    box(22*s,39,2,14,7,30,shell,1.4)
    box(22*s,39,17.3,8,2.2,1,ice)
    for i in range(6):box(s*(14+i*2.7),-54.5,26.2,1.2,3.4 if i%2 else 5.5,.7,dark)
box(0,38.6,15,17,2,1.1,copper,.35)
halo=finish('Halo',-46)

# A replaceable fictional ion cell. The same mesh is instanced on floor pads.
box(0,0,0,47,86,32,graphite,3)
box(0,1,16,42,72,6,alloy,2)
box(0,0,19,31,50,4,dark,1)
box(0,0,20.8,25,45,2,shell,1)
for j in range(6):
    box(0,j*6-15,22,16,3.5,1.8,ice if j>1 else lime,.5,.22)
for s in (-1,1):
    box(20*s,5,20.3,3.4,50,3,graphite,.9)
    for j in range(4):box(21*s,-13+j*9,22,5,3,2,copper,.2)
    box(23*s,0,0,6,67,24,alloy,1.3)
    box(25*s,0,0,2,49,6,ice,.4)
    for i in (-1,1):bolt(s*15,i*31,19,2.2,dark)
box(0,39,0,53,13,38,dark,2)
box(0,43,0,54,4.5,38,copper,.7)
box(0,49,0,41,8,25,shell,1)
box(0,-40,0,53,12,39,copper,1)
box(0,-47,0,57,12,40,shell,2)
for i in range(5):
    box((i-2)*7,-48,20,5,4,1,mark,.25)
cell=finish('Cell',54)

objects=[halo,cell]
bpy.ops.object.select_all(action='DESELECT')
for o in objects:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(out/'camera-kit.glb'),use_selection=True,export_format='GLB',
                          export_vertex_color='ACTIVE',export_materials='PLACEHOLDER',
                          export_cameras=False,export_lights=False,export_yup=True)
halo.rotation_euler[2]=-.36
cell.rotation_euler[2]=.28
bpy.ops.object.camera_add(location=(0,-343,112))
cam=bpy.context.object
cam.rotation_euler=(Vector((0,0,-4))-cam.location).to_track_quat('-Z','Y').to_euler()
scene.camera=cam
cam.data.type='ORTHO'
cam.data.ortho_scale=217
cam.data.clip_end=1500
for key,rgb,power,span in [((-105,-140,152),(1,.92,.72),530000,118),((80,104,129),(.73,.88,1),920000,80),((150,-100,14),(.4,.59,1),440000,109)]:
    bpy.ops.object.light_add(type='AREA',location=key)
    lamp=bpy.context.object
    lamp.rotation_euler=(-Vector(key)).to_track_quat('-Z','Y').to_euler()
    lamp.data.energy,lamp.data.color,lamp.data.size=power,rgb,span
scene.render.film_transparent=True
scene.render.filepath=str(out/'camera-kit.png')
bpy.ops.wm.save_as_mainfile(filepath=str(out/'camera-kit.blend'),compress=True)
bpy.ops.render.render(write_still=True)
