"""Low-poly hard surfaces, bevel bands, and a Cycles contact bake for AR assets.
Coordinates are game model X (forward), Y (up), Z (across). A complete
moving part is a single indexed, vertex-coloured batch in the mobile build.
"""
import math
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector

black=(.008,.011,.015)
rubber=(.017,.023,.028)
carbon=(.036,.047,.055)
steel=(.11,.133,.155)
alloy=(.205,.24,.255)
nickel=(.465,.505,.535)
chalk=(.72,.74,.713)
brass=(.59,.262,.065)
signal=(.96,.33,.048)
ice=(.04,.765,.936)

def tint(c,f):
    return tuple(min(1.,i*f) for i in c)

def studio(samples=320):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.render.engine='CYCLES'
    scene.cycles.samples=samples
    scene.cycles.use_adaptive_sampling=True
    scene.cycles.adaptive_threshold=.019
    scene.cycles.use_denoising=False
    scene.render.bake.target='VERTEX_COLORS'
    scene.render.bake.use_clear=True
    scene.world=bpy.data.worlds.new('Softbox')
    scene.world.color=(.086,.099,.127)
    scene.render.film_transparent=True
    return scene

def preview(title,parts,distance,angle,size,folder=Path('artifacts')):
    scene=bpy.context.scene
    for part in parts:part.hide_render=False
    bpy.ops.object.camera_add(location=angle)
    eye=bpy.context.object
    eye.rotation_euler=(-Vector(angle)).to_track_quat('-Z','Y').to_euler()
    eye.data.clip_end=12000
    eye.data.type='ORTHO'
    eye.data.ortho_scale=distance
    scene.camera=eye
    for point,rgb,power,span in [
        ((-.55,-.54,.79),(1,.91,.77),27,1.11),
        ((.37,.53,.6),(.59,.8,1),34,.65),
        ((.61,-.67,.08),(.59,.79,1),11,.56),
        ((-.75,-.14,-.64),(.83,.95,1),7,.59)
    ]:
        loc=Vector(point)*distance
        bpy.ops.object.light_add(type='AREA',location=loc)
        lamp=bpy.context.object
        lamp.rotation_euler=(-loc).to_track_quat('-Z','Y').to_euler()
        lamp.data.energy=power*distance**2
        lamp.data.color=rgb
        lamp.data.size=span*distance
    scene.render.resolution_x,scene.render.resolution_y=size
    scene.render.resolution_percentage=100
    scene.render.filepath=str((folder/(title+'.png')).resolve())
    bpy.ops.wm.save_as_mainfile(filepath=str((folder/(title+'.blend')).resolve()),compress=True)
    bpy.ops.render.render(write_still=True)

def export(name,objects,folder=Path('artifacts')):
    folder.mkdir(exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str((folder/(name+'.glb')).resolve()),
                             use_selection=True,export_format='GLB',
                             export_vertex_color='ACTIVE',export_materials='PLACEHOLDER',
                             export_cameras=False,export_lights=False,export_yup=True)

class Shell:
    def __init__(self,simple=False):
        self.simple=simple
        self.vertices=[]
        self.faces=[]
        self.colors=[]

    def face(self,indices,color):
        self.faces.append(tuple(indices))
        self.colors.append(color)

    def loft(self,rings,colors,cap=True):
        n=len(rings[0])
        base=len(self.vertices)
        for ring in rings:
            assert n==len(ring)
            self.vertices.extend((x,-z,y) for x,y,z in ring)
        if cap:self.face(reversed(range(base,base+n)),colors[0])
        for k,c in enumerate(colors):
            a=base+k*n
            for j in range(n):
                i=a+j
                q=a+(j+1)%n
                self.face((i,q,q+n,i+n),c)
        if cap:
            start=base+(len(rings)-1)*n
            self.face(range(start,start+n),colors[-1])

    def slab(self,outline,z,d,c,bevel=0):
        # An inset ring on both faces catches a narrow moving highlight.
        if self.simple and (d<18 or bevel<1.8):bevel=0
        if not bevel:
            self.loft([[(x,y,z+side*d*.5) for x,y in outline] for side in (-1,1)],[c])
            return
        ring=[]
        b=min(d*.42,bevel)
        for i,(x,y) in enumerate(outline):
            a=Vector(outline[i-1])-Vector((x,y))
            h=Vector(outline[(i+1)%len(outline)])-Vector((x,y))
            u=(a.normalized()+h.normalized()).normalized()
            u*=min(b*2.2,b/max(.22,abs(u.x*a.y-u.y*a.x)/a.length),min(a.length,h.length)*.42)
            ring.append((x+u.x,y+u.y))
        self.loft([[(x,y,z+v) for x,y in loop] for v,loop in
                   ((-.5*d,ring),(-.5*d+b,outline),(.5*d-b,outline),(.5*d,ring))],
                  [tint(c,1.16),c,tint(c,1.16)])

    def block(self,x,y,z,w,h,d,c,b=0,a=0):
        if self.simple:
            if min(w,h,d)<1.25 and max(c)<.65:return
            if min(w,h,d)<19:b=0
        x0=w*.5
        y0=h*.5
        k=min(b*1.35,x0*.67,y0*.67)
        pts=([(-x0+k,y0),(x0-k,y0),(x0,y0-k),(x0,-y0+k),(x0-k,-y0),
              (-x0+k,-y0),(-x0,-y0+k),(-x0,y0-k)] if k else
             [(-x0,y0),(x0,y0),(x0,-y0),(-x0,-y0)])
        cs,sn=math.cos(a),math.sin(a)
        self.slab([(x+u*cs-v*sn,y+u*sn+v*cs) for u,v in pts],z,d,c,b)

    def drum(self,x,y,z,bands,n=12,axis='x',angle=0):
        if self.simple:n=min(n,8)
        loops=[]
        for pos,r,_ in bands:
            pts=[]
            for j in range(n):
                theta=angle+math.tau*j/n
                a=math.cos(theta)*r
                b=math.sin(theta)*r
                u,v,w={'x':(pos,a,b),'z':(a,b,pos),'y':(a,pos,b)}[axis]
                pts.append((x+u,y+v,z+w))
            loops.append(pts)
        self.loft(loops,[c for _,_,c in bands[:-1]])

    def cylinder(self,x,y,z,r,d,c,n=12,axis='x',angle=0):
        self.drum(x,y,z,[(-d*.5,r,c),(d*.5,r,c)],n,axis,angle)

    def stud(self,x,y,z,r,face='z',c=steel):
        if self.simple:return
        # Six-sided enamelled inset, with a recessed hex centre.
        s=-1 if z<0 and face=='z' or face=='x' else 1
        self.drum(x,y,z,[(0,r*.98,black),(.6*s,r,black),(.69*s,r*.83,c),
                         (1.27*s,r*.69,c),(1.34*s,r*.44,rubber),
                         (1.3*s,r*.31,black),(.98*s,r*.31,black)],6,face,.35)

    def bake(self,name,metal=.62,rough=.345,contrast=.74):
        mesh=bpy.data.meshes.new(name+' surface')
        mesh.from_pydata(self.vertices,[],self.faces)
        mesh.update()
        obj=bpy.data.objects.new(name,mesh)
        bpy.context.collection.objects.link(obj)
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        bpy.context.view_layer.objects.active=obj
        cols=mesh.color_attributes
        layer=cols.new(name='Pigment',type='FLOAT_COLOR',domain='CORNER')
        for poly,c in zip(mesh.polygons,self.colors):
            for i in poly.loop_indices:layer.data[i].color=(*c,1)
        bm=bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        bm.to_mesh(mesh)
        bm.free()
        mat=bpy.data.materials.new(name+'  /  layered alloy')
        mat.use_nodes=True
        bsdf=mat.node_tree.nodes.get('Principled BSDF')
        bsdf.inputs['Metallic'].default_value=metal
        bsdf.inputs['Roughness'].default_value=rough
        pigment=mat.node_tree.nodes.new('ShaderNodeVertexColor')
        pigment.layer_name='Pigment'
        mat.node_tree.links.new(pigment.outputs['Color'],bsdf.inputs['Base Color'])
        obj.data.materials.append(mat)
        shadow=cols.new(name='Bounce',type='FLOAT_COLOR',domain='CORNER')
        cols.active_color=shadow
        bpy.ops.object.bake(type='AO',target='VERTEX_COLORS')
        paint,shadow=cols['Pigment'],cols['Bounce']
        assert max(v.color[0] for v in shadow.data)>.3
        for j,s in enumerate(shadow.data):
            v=paint.data[j]
            v.color=(*tint(v.color[:3],1-contrast*(1-s.color[0])),1)
        cols.remove(shadow)
        cols.active_color=cols['Pigment']
        mesh.calc_loop_triangles()
        print('Baked',name,len(mesh.loop_triangles),'triangles',flush=True)
        return obj
