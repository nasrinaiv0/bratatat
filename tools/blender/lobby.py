"""Build an editable, posed Blender studio from the live Bratatat turntable."""
import argparse
import json
from math import radians, sin, cos
from pathlib import Path
import subprocess
import sys
import time

import bpy

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
from render import aim, configure_cycles, probe


class Finish:
    """Principled materials with physically scaled fine surface breakup."""
    def __init__(self, title):
        self.mat = bpy.data.materials.new(title)
        if not self.mat.node_tree:
            self.mat.use_nodes = True
        self.tree = self.mat.node_tree
        self.shader = self.tree.nodes['Principled BSDF']
        self.shader.location = (300, 450)
        self.tree.nodes['Material Output'].location = (660, 450)

    def node(self, kind, x, y):
        n = self.tree.nodes.new('ShaderNode' + kind)
        n.location = (x, y)
        return n

    def assign(self, node, key, source):
        if isinstance(source, bpy.types.NodeSocket):
            self.tree.links.new(source, node.inputs[key])
        else:
            node.inputs[key].default_value = source

    def set(self, key, value):
        self.assign(self.shader, key, value)

    def math(self, op, a, b, x, y):
        n = self.node('Math', x, y)
        n.operation = op
        self.assign(n, 0, a)
        self.assign(n, 1, b)
        return n.outputs[0]

    def mix(self, fac, a, b, x, y):
        n = self.node('MixRGB', x, y)
        for i, source in enumerate((fac, a, b)):
            self.assign(n, i, source)
        return n.outputs[0]

    def texture(self, image, uv_name, y):
        uv = self.node('UVMap', -1860, y)
        uv.uv_map = uv_name
        tex = self.node('TexImage', -1630, y)
        tex.image = image
        tex.interpolation = 'Cubic'
        self.assign(tex, 'Vector', uv.outputs[0])
        return tex.outputs[0]

    def grain(self, roughness, height=None):
        # Object coordinates are metres. Dust and small scratches modulate
        # roughness independently of the normal relief on the painted plates.
        xyz = self.node('TexCoord', -1470, -570)
        texture = self.node('TexNoise', -1230, -570)
        self.assign(texture, 'Vector', xyz.outputs['Object'])
        texture.inputs['Scale'].default_value = 840
        texture.inputs['Detail'].default_value = 2
        grain = texture.outputs['Fac']
        drift = self.math('SUBTRACT', grain, .5, -920, -720)
        delta = self.math('MULTIPLY', drift, .36, -690, -720)
        if height is None:
            # Anisotropic scuffs on hard-surface paint. Use a much lower
            # frequency for the tint so the silhouette stays readable.
            stretch = self.node('VectorMath', -1230, -940)
            stretch.operation = 'MULTIPLY'
            self.assign(stretch, 0, xyz.outputs['Object'])
            stretch.inputs[1].default_value = (1.8, .58, 13)
            scratches = self.node('TexNoise', -965, -945)
            self.assign(scratches, 'Vector', stretch.outputs[0])
            scratches.inputs['Scale'].default_value = 93
            scratches.inputs['Detail'].default_value = 1.5
            cut = self.math('SUBTRACT', scratches.outputs['Fac'], .64, -660, -935)
            cut.node.use_clamp = True
            groove = self.math('MULTIPLY', cut, 1.8, -410, -935)
            grain = self.math('SUBTRACT', grain, groove, -160, -675)
            delta = self.math('ADD', delta, groove, -190, -880)
        self.set('Roughness', self.math('ADD', roughness, delta, 40, -100))
        bump = self.node('Bump', 30, -410)
        bump.inputs['Strength'].default_value = .34
        bump.inputs['Distance'].default_value = .00048
        if height is not None:
            wear = self.math('MULTIPLY', grain, .16, -680, -470)
            grain = self.math('ADD', height, wear, -310, -470)
            bump.inputs['Distance'].default_value = .0022
        self.assign(bump, 'Height', grain)
        self.set('Normal', bump.outputs[0])

    def suit(self, files):
        images = []
        for file in files:
            img = bpy.data.images.load(str(ROOT / 'public' / (file+'.webp')), check_existing=True)
            img.pack()
            images.append(img)
        base = self.texture(images[0], 'Front and back', 920)
        side = self.texture(images[-1], 'Profile', 540)
        mask = self.node('Attribute', -1640, 170)
        mask.attribute_name = 'Profile weight'
        # Negative weights sample the opposite front/back island.
        source = self.math('LESS_THAN', mask.outputs['Fac'], 0, -1390, 80)
        side = self.mix(source, side, self.texture(images[0], 'Profile', -120), -1080, 380)
        weight = self.math('ABSOLUTE', mask.outputs['Fac'], 0, -1050, 700)
        color = self.mix(weight, base, side, -800, 800)
        skin = self.node('Attribute', -1210, -210)
        skin.attribute_name = 'Face'
        face = skin.outputs['Fac']
        luminance = self.node('RGBToBW', -595, 620)
        self.assign(luminance, 0, color)
        luma = luminance.outputs[0]
        mask = self.math('MULTIPLY', luma, 3.8, -400, 600)
        mask.node.use_clamp = True
        armor = self.math('MULTIPLY', mask, self.math('SUBTRACT', 1, face, -890, -40), -250, 380)
        self.set('Base Color', color)
        self.set('Metallic', self.math('MULTIPLY', armor, .47, 20, 605))
        self.set('Coat Weight', self.math('MULTIPLY', armor, .23, 20, 820))
        self.set('Coat Roughness', .28)
        self.set('Subsurface Weight', self.math('MULTIPLY', face, .16, -210, -140))
        self.set('Subsurface Scale', .002)
        self.set('Specular IOR Level', .32)
        gloss = self.math('MULTIPLY', mask, .33, -365, 120)
        rough = self.math('SUBTRACT', .75, gloss, -165, 90)
        self.grain(rough, luma)
        self.mat.cycles.emission_sampling = 'NONE'
        return self.mat

    def hard_surface(self, data):
        if data['painted']:
            color = self.node('VertexColor', -260, 590)
            color.layer_name = 'Tint'
            self.set('Base Color', color.outputs['Color'])
        else:
            self.set('Base Color', (*data['rgb'], 1))
        self.set('Alpha', data['alpha'])
        self.set('Metallic', data['metal'])
        if max(data['emission']) > 0:
            self.set('Emission Color', (*data['emission'], 1))
            energy = {'hot': 19, 'orange': 5, 'glow': 1.45}.get(self.mat.name, 3)
            self.set('Emission Strength', energy)
            self.set('Roughness', .23)
        else:
            if data['metal'] > .15:
                self.set('Coat Weight', .26)
                self.set('Coat Roughness', .27)
            self.grain(data['rough'])
        return self.mat


def pieces(values, n):
    return [tuple(values[i:i+n]) for i in range(0,len(values),n)]


def build_model(name):
    raw = subprocess.run(['node', str(HERE/'lobby.mjs'), name], cwd=ROOT,
                         stdout=subprocess.PIPE, check=True)
    model = json.loads(raw.stdout)
    finishes = {}
    parts = {}
    for item in model['meshes']:
        key = item['material']
        if key not in finishes:
            f = Finish(key)
            finishes[key] = f.suit(model['files']) if key == 'atlas' else f.hard_surface(model['finishes'][key])
        # Group the solid pieces by their named assembly and finish so each
        # can be edited without changing another assembly's UV seams.
        parts.setdefault((item['part'], key), []).append(item)
    for (part, key), sources in parts.items():
        verts, faces, normals, front, side, colors = [], [], [], [], [], []
        for src in sources:
            offset = len(verts)
            faces.extend(tuple(i+offset for i in f) for f in pieces(src['indices'], 3))
            verts.extend((x*.01,-z*.01,y*.01) for x,y,z in pieces(src['positions'],3))
            normals.extend((x,-z,y) for x,y,z in pieces(src['normals'],3))
            if 'colors' in src:
                colors.extend(pieces(src['colors'], 3))
            if key == 'atlas':
                front.extend(pieces(src['uv'],2))
                side.extend(pieces(src['side'],3))
        mesh = bpy.data.meshes.new(part+' / '+key)
        mesh.from_pydata(verts, [], faces)
        mesh.materials.append(finishes[key])
        mesh.update()
        for p in mesh.polygons:
            p.use_smooth = True
        mesh.normals_split_custom_set_from_vertices(normals)
        if colors:
            tint = mesh.color_attributes.new(name='Tint', type='FLOAT_COLOR', domain='POINT')
            for i, rgb in enumerate(colors):
                tint.data[i].color = (*rgb, 1)
        if front:
            for title, coords in [('Front and back',front), ('Profile',side)]:
                layer = mesh.uv_layers.new(name=title)
                for loop in mesh.loops:
                    layer.data[loop.index].uv = coords[loop.vertex_index][:2]
            weights = mesh.attributes.new('Profile weight', 'FLOAT', 'POINT')
            weights.data.foreach_set('value', [v[2] for v in side])
            skin = mesh.attributes.new('Face', 'FLOAT', 'POINT')
            for i, (x,y,z) in enumerate(verts):
                if name in ('Bratatat','Volt') and y < -.04 and z > 1.574:
                    distance = (x/.071)**2 + ((z-1.675)/.092)**2
                    skin.data[i].value = max(0, min(1, 2.2 - 1.7*distance))
        obj = bpy.data.objects.new(mesh.name,mesh)
        bpy.context.collection.objects.link(obj)
    print(name, len(parts), 'assemblies', len(finishes), 'finishes',flush=True)


def studio(scene, name, framing, height, angle):
    scene.render.resolution_x = round(height*.80)
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.cycles.max_bounces = 3
    scene.cycles.adaptive_threshold = .017
    scene.cycles.adaptive_min_samples = 16
    scene.cycles.diffuse_bounces = 1
    scene.cycles.glossy_bounces = 2
    scene.cycles.caustics_reflective = False
    scene.cycles.caustics_refractive = False
    scene.world = bpy.data.worlds.new('Cool studio')
    if not scene.world.node_tree:
        scene.world.use_nodes = True
    scene.world.node_tree.nodes['Background'].inputs[0].default_value = (.085,.115,.17,1)
    # Curved studio sweep. The seamless background can receive both rim
    # lights, and the boots project real contact shadows onto its floor.
    path = [(-10,-.007),(1,-.007)] + [(1+1.6*sin(radians(a)),1.593-1.6*cos(radians(a)))
                                       for a in range(5,91,5)] + [(2.6,8)]
    mesh = bpy.data.meshes.new('Cyclorama')
    mesh.from_pydata([(x,y,z) for y,z in path for x in (-12,12)],[],
                     [(i,i+1,i+3,i+2) for i in range(0,len(path)*2-2,2)])
    obj = bpy.data.objects.new('Cyclorama',mesh)
    scene.collection.objects.link(obj)
    floor = bpy.data.materials.new('Slate')
    if not floor.node_tree:
        floor.use_nodes = True
    slate = floor.node_tree.nodes['Principled BSDF']
    slate.inputs['Base Color'].default_value = (.022,.039,.065,1)
    slate.inputs['Roughness'].default_value = .84
    slate.inputs['Specular IOR Level'].default_value = .13
    mesh.materials.append(floor)
    for poly in mesh.polygons:
        poly.use_smooth = True
    def lamp(label, pos, power, color, width, depth, target=(0,0,1.23)):
        bpy.ops.object.light_add(type='AREA', location=pos)
        ob=bpy.context.object
        ob.name=label
        ob.data.shape='RECTANGLE'
        ob.data.size,ob.data.size_y=width,depth
        ob.data.energy=power
        ob.data.color=color
        aim(ob,target)
    lamp('Key',(-1.5,-2.3,2.75),166,(1,.876,.78),1.65,1.1)
    lamp('Fill',(1.6,-2.3,1.9),58,(.67,.79,1),1.5,2)
    lamp('Rim',(1.5,1.2,2.35),264,(.41,.69,1),.6,2.2)
    lamp('Amber edge',(-1.8,.46,1.75),114,(1,.52,.31),.32,1.85)
    lamp('Overhead',(0,.2,3.1),77,(.78,.88,1),1.7,.45)
    lamp('Backdrop',(0,.7,1.24),62,(.37,.58,1),1,1,(0,2.6,1.35))
    bpy.ops.object.camera_add()
    cam=bpy.context.object
    scene.camera=cam
    cam.data.lens=79
    cam.data.sensor_height=36
    cam.data.sensor_fit='VERTICAL'
    center,distance,tilt = {'full':(.91,4.55,.1), 'portrait':(1.415,2.08,.073),
                            'head':(1.62,1.075,.06)}[framing]
    if name.endswith(' Drone'):
        center = .985
        distance = 4.75 if framing == 'full' else 3.1
    elif framing == 'full':
        distance = 5.05
    cam.location=(sin(radians(angle))*distance,-cos(radians(angle))*distance,center+tilt)
    aim(cam,(0,0,center))


def optical_bloom(scene):
    # Small, thresholded halo around high-radiance geometry only.
    tree = bpy.data.node_groups.new('Studio lens', 'CompositorNodeTree')
    scene.compositing_node_group = tree
    tree.interface.new_socket(name='Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    render = tree.nodes.new('CompositorNodeRLayers')
    render.location = (-400, 0)
    glow = tree.nodes.new('CompositorNodeGlare')
    if 'Type' in glow.inputs:
        glow.inputs['Type'].default_value = 'Fog Glow'
    else:
        glow.glare_type = 'FOG_GLOW'
    glow.inputs['Threshold'].default_value = 2.1
    glow.inputs['Size'].default_value = .4
    glow.inputs['Strength'].default_value = .53
    output = tree.nodes.new('NodeGroupOutput')
    output.location = (360, 0)
    tree.links.new(render.outputs['Image'], glow.inputs['Image'])
    tree.links.new(glow.outputs['Image'], output.inputs['Image'])


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--name',default='Bratatat')
    parser.add_argument('--framing',choices=['full','portrait','head'],default='portrait')
    parser.add_argument('--height',type=int,default=960)
    parser.add_argument('--angle',type=float,default=-17)
    parser.add_argument('--output',type=Path,required=True)
    parser.add_argument('--device',choices=['auto','cpu','gpu','cuda','optix'],default='auto')
    parser.add_argument('--proof',action='store_true',help='Fast lighting proof, excluded from the master')
    parser.add_argument('--save',action='store_true',help='Save the editable .blend with packed materials')
    args=parser.parse_args(sys.argv[sys.argv.index('--')+1:])
    if bpy.app.version < (5,0,0) or bpy.app.version_cycle!='release':
        raise RuntimeError('This studio requires a stable Blender 5 release')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    scene=bpy.context.scene
    engine,devices=configure_cycles(scene,args.device)
    build_model(args.name)
    studio(scene,args.name,args.framing,args.height,args.angle)
    optical_bloom(scene)
    args.output.parent.mkdir(exist_ok=True,parents=True)
    scene.render.filepath=str(args.output.resolve().with_suffix('.png'))
    elapsed=probe(scene,engine)
    print('Cycles device',engine,devices,'probe duration',elapsed,flush=True)
    if args.save:
        path = args.output.resolve()
        scene.render.filepath = '//validation/' + path.stem + '-portrait.png'
        bpy.ops.wm.save_as_mainfile(filepath=str(path.with_suffix('.blend')),
                                    relative_remap=False, compress=True)
        scene.render.filepath = str(path.with_suffix('.png'))
    if args.proof:
        scene.cycles.samples=5
        scene.cycles.adaptive_min_samples=2
    start=time.perf_counter()
    if 'FINISHED' not in bpy.ops.render.render(write_still=True):
        raise RuntimeError('Studio render failed')
    print('Render seconds',round(time.perf_counter()-start,2),flush=True)


if __name__ == '__main__':
    main()
