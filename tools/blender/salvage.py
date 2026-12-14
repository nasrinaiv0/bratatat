"""Build an isolated Tidebreak salvage splash shot, with optional small CPU bake."""
import argparse
import json
from pathlib import Path
import sys
import time

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from render import configure_cycles, probe


def finish(name, color, roughness=.36, metal=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    shader = mat.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = (*color,1)
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = metal
    return mat


def cube(name, center, dimensions, color):
    bpy.ops.mesh.primitive_cube_add(location=center)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = dimensions
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(finish(name,color))
    return obj


def fluid(obj, kind):
    mod = obj.modifiers.new('Liquid ' + kind.lower(), 'FLUID')
    mod.fluid_type = kind
    bpy.context.view_layer.update()
    return getattr(mod, kind.lower() + '_settings')


def build(path, resolution, frames):
    if bpy.app.version_cycle != 'release' or bpy.app.version < (5, 3, 0):
        raise RuntimeError('Use a stable Blender release, 5.3 or newer')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.frame_end = frames
    scene.render.fps = 24
    scene.render.resolution_percentage = 100
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    configure_cycles(scene)
    scene.world = bpy.data.worlds.new('Sky')
    scene.world.color = (.2,.38,.6)
    scene.world.node_tree.nodes['Background'].inputs['Color'].default_value = (.12,.21,.34,1)

    # The same half-metre-scale salvage case as the game. One-way coupling
    # lets the falling rigid body disturb the liquid. There is no fluid lift.
    floor = cube('Lagoon bed', (0,0,-.13), (12,12,.25), (.23,.31,.26))
    bpy.ops.rigidbody.object_add(type='PASSIVE')
    floor.rigid_body.collision_shape = 'BOX'
    case = cube('Salvage', (0,0,1.73), (.66,.66,.58), (.95,.31,.016))
    case.rotation_euler = (.09,.2,.17)
    bpy.ops.rigidbody.object_add(type='ACTIVE')
    case.rigid_body.collision_shape = 'BOX'
    case.rigid_body.mass = 2.2
    bevel = case.modifiers.new('Rounded casing','BEVEL')
    bevel.width, bevel.segments = .025, 3
    fluid(case,'EFFECTOR').surface_distance = .001
    for y in (-.22,.22):
        strap = cube('Carbon strap',(0,y,0),(.672,.073,.605),(.018,.025,.035))
        strap.parent = case

    # A pinned pennant provides a cloth and wind control in the same shot.
    cube('Marker mast',(-1.37,.74,1.21),(.06,.06,2.41),(.065,.087,.1))
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=14,y_subdivisions=7,size=1,location=(-.97,.74,2.08))
    flag = bpy.context.object
    flag.name = 'Relay pennant'
    flag.rotation_euler.x = 1.57
    flag.scale = (.82,.39,1)
    bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
    pins = flag.vertex_groups.new(name='Mast')
    pins.add([v.index for v in flag.data.vertices if v.co.x < -.395],1,'REPLACE')
    cloth = flag.modifiers.new('Wind response','CLOTH')
    cloth.settings.vertex_group_mass = pins.name
    cloth.settings.quality = 5
    cloth.settings.mass = .07
    cloth.point_cache.frame_end = frames
    fabric = finish('Volt scarlet',(.68,.012,.022),.68)
    flag.data.materials.append(fabric)
    bpy.ops.object.effector_add(type='WIND',location=(-2,2,2))
    wind = bpy.context.object
    wind.rotation_euler = Vector((.92,-.42,.29)).to_track_quat('Z','Y').to_euler()
    wind.field.strength = 340
    wind.field.noise = 1

    source = cube('Initial lagoon volume',(0,0,.51),(3.92,3.92,.98),(.025,.31,.37))
    flow = fluid(source,'FLOW')
    flow.flow_type = 'LIQUID'
    flow.flow_behavior = 'GEOMETRY'
    source.display_type = 'WIRE'
    source.hide_render = True
    tank = cube('Liquid surface',(0,0,1.5),(4,4,3),(.036,.38,.45))
    domain = fluid(tank,'DOMAIN')
    domain.domain_type = 'LIQUID'
    domain.resolution_max = resolution
    domain.cache_frame_end = frames
    domain.cache_type = 'MODULAR'
    domain.cache_directory = '//cache-salvage'
    domain.use_mesh = True
    domain.effector_weights.wind = 0
    mat = tank.data.materials[0]
    bsdf = mat.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (.06,.56,.62,1)
    bsdf.inputs['IOR'].default_value = 1.333
    bsdf.inputs['Transmission Weight'].default_value = .84
    bsdf.inputs['Roughness'].default_value = .055
    bpy.ops.object.light_add(type='AREA',location=(1,-.8,4))
    lamp = bpy.context.object
    lamp.data.energy, lamp.data.size = 390, 2.4
    bpy.ops.object.light_add(type='AREA',location=(-2.5,1.8,3.7))
    rim = bpy.context.object
    rim.rotation_euler = (Vector((0,0,1))-rim.location).to_track_quat('-Z','Y').to_euler()
    rim.data.energy, rim.data.size = 420, 1.85
    rim.data.color = (.47,.75,1.)
    bpy.ops.object.camera_add(location=(2.65,-5.2,3.05))
    cam = scene.camera = bpy.context.object
    cam.rotation_euler = (Vector((-.24,0,1.24))-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.lens = 46
    bpy.ops.object.select_all(action='DESELECT')
    tank.select_set(True)
    bpy.context.view_layer.objects.active = tank
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(path),compress=True)
    return scene, domain, case, flag, tank


def main(argv):
    parser = argparse.ArgumentParser()
    parser.add_argument('output', type=Path)
    parser.add_argument('--frames', type=int, default=48)
    parser.add_argument('--resolution', type=int, default=48)
    parser.add_argument('--still', action='store_true', help='Validate a 512px still at the end of a bake')
    parser.add_argument('--bake', action='store_true')
    args = parser.parse_args(argv)
    if args.still and not args.bake:
        parser.error('--still requires --bake')
    path = args.output.resolve()
    path.parent.mkdir(parents=True, exist_ok=True)
    if args.bake and (path.parent/'cache-salvage').exists():
        raise RuntimeError('Choose an empty output directory for a fresh cache')
    scene, domain, case, flag, tank = build(path,args.resolution,args.frames)
    if not args.bake:
        return
    start = time.perf_counter()
    for operation in (bpy.ops.fluid.bake_data,bpy.ops.fluid.bake_mesh):
        if 'FINISHED' not in operation():
            raise RuntimeError('Mantaflow bake failed')
    stats = []
    depsgraph = bpy.context.evaluated_depsgraph_get()
    for frame in range(1,args.frames+1):
        scene.frame_set(frame)
        mesh = tank.evaluated_get(depsgraph).data
        cloth = flag.evaluated_get(depsgraph).data
        stats.append(dict(frame=frame, faces=len(mesh.polygons),
                          case_height=case.matrix_world.translation.z,
                          cloth_tip=tuple(cloth.vertices[-1].co)))
    if not (domain.has_cache_baked_data and domain.has_cache_baked_mesh and
            stats[-1]['faces'] > 6 and stats[-1]['case_height'] < stats[0]['case_height']
            and stats[-1]['cloth_tip'] != stats[0]['cloth_tip']):
        raise RuntimeError('Expected a fluid surface, falling case and cloth motion')
    report = dict(version=bpy.app.version_string, resolution=args.resolution,
                  seconds=round(time.perf_counter()-start,2), samples=stats)
    if args.still:
        backend, devices = configure_cycles(scene)
        scene.cycles.max_bounces = 4
        scene.cycles.caustics_refractive = scene.cycles.caustics_reflective = False
        # Show the impact while the top of the case is still above water.
        report['still_frame'] = min(11,args.frames)
        scene.frame_set(report['still_frame'])
        scene.render.resolution_percentage = 40
        scene.render.filepath = str(path.with_suffix('.png'))
        report.update(backend=backend, devices=devices, probe_seconds=probe(scene,backend))
        start = time.perf_counter()
        if 'FINISHED' not in bpy.ops.render.render(write_still=True):
            raise RuntimeError('Splash render failed')
        report.update(render_seconds=round(time.perf_counter()-start,2), max_samples=scene.cycles.samples)
    path.with_suffix('.json').write_text(json.dumps(report,indent=2)+'\n')
    print('Verified splash shot',stats[-1],flush=True)


if __name__ == '__main__':
    main(sys.argv[sys.argv.index('--') + 1:])
