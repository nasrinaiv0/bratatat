"""Headless adaptive Cycles validation (500 samples maximum) of the editable Volt master.

python tools/blender/render.py --blend Volt.blend --device cpu --height 512 --output-dir renders
blender -b Volt.blend --python-exit-code 1 --python tools/blender/render.py -- --device gpu
Use --device gpu on an external workstation to require a hardware backend.
"""
import argparse
import json
from math import cos, radians, sin
from pathlib import Path
import sys
from time import perf_counter

import bpy
import _cycles
from mathutils import Vector


SAMPLES = 500
VIEWS = {'front': 0, 'side': -90, 'rear': 180, 'three-quarter': -40, 'top': None}
BACKENDS = ('OPTIX', 'CUDA', 'HIP', 'METAL', 'ONEAPI')


def cycles_device(scene, request):
    """Pick one backend. A required GPU must never fall back to the CPU."""
    preferences = bpy.context.preferences.addons['cycles'].preferences
    if request != 'cpu':
        options = BACKENDS if request in ('auto', 'gpu') else (request.upper(),)
        for backend in options:
            try:
                preferences.compute_device_type = backend
                # Read the hardware list, not saved preferences for old cards.
                devices = preferences.get_devices_for_type(backend)
            except (TypeError, ValueError, RuntimeError):
                continue  # Backend not present in this Blender build.
            available = {d.id: d.name for d in devices if d.type == backend
                         and getattr(d, 'meets_driver_requirement', True)}
            if not available:
                continue
            for device in preferences.devices:
                device.use = device.type == backend and device.id in available
            if not preferences.has_active_device():
                continue
            scene.cycles.device = 'GPU'
            return backend, list(available.values())
        if request != 'auto':
            raise RuntimeError(f'Cycles cannot find a compatible {request} device. '
                               'Check Blender support and the vendor driver.')
    if request == 'auto':
        print('No compatible Cycles GPU detected. Using CPU rendering.', flush=True)
    scene.cycles.device = 'CPU'
    return 'CPU', [d.name for d in preferences.get_devices_for_type('CPU')]


def configure_cycles(scene, request='auto'):
    scene.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    backend, devices = cycles_device(scene, request)
    if not devices:
        raise RuntimeError(f'Empty Cycles device list for {backend}')
    settings = scene.cycles
    settings.samples = settings.preview_samples = SAMPLES
    settings.use_adaptive_sampling = True
    settings.adaptive_threshold = 0.01
    settings.adaptive_min_samples = 32
    settings.denoising_use_gpu = False
    if backend != 'CPU' and prefs.has_optixdenoiser_gpu_devices():
        settings.denoiser = 'OPTIX'
        settings.denoising_use_gpu = True
        settings.use_denoising = True
    elif _cycles.with_openimagedenoise:
        settings.denoiser = 'OPENIMAGEDENOISE'
        settings.denoising_use_gpu = backend != 'CPU' and prefs.has_oidn_gpu_devices()
        settings.use_denoising = True
    else:
        settings.use_denoising = False
    settings.use_preview_denoising = settings.use_denoising
    if settings.use_denoising:
        settings.preview_denoiser = settings.denoiser
        settings.preview_denoising_use_gpu = settings.denoising_use_gpu
    return backend, devices


def probe(scene, backend):
    # Use the same backend restriction as Blender's --cycles-device flag.
    # A bare GPU backend excludes CPU from the device mask, even in auto mode.
    if not _cycles.set_device_override(backend):
        raise RuntimeError(f'Failed to restrict Cycles to {backend}')
    width, height = scene.render.resolution_x, scene.render.resolution_y
    scale = scene.render.resolution_percentage
    start = perf_counter()
    try:
        scene.render.resolution_percentage = 100
        scene.render.resolution_x = scene.render.resolution_y = 32
        scene.cycles.samples = 1
        if 'FINISHED' not in bpy.ops.render.render():
            raise RuntimeError(f'{backend} probe render failed')
    finally:
        scene.render.resolution_x, scene.render.resolution_y = width, height
        scene.render.resolution_percentage = scale
        scene.cycles.samples = SAMPLES
    return round(perf_counter() - start, 3)


def aim(obj, point):
    obj.rotation_euler = (Vector(point) - obj.location).to_track_quat('-Z', 'Y').to_euler()


def studio(scene, height):
    """A fixed-scale orthographic turntable with a neutral floor."""
    master = bpy.data.objects.get('Volt_Master')
    if not master or master.type != 'MESH':
        raise RuntimeError('Open the editable master, not the exported game mesh')
    for obj in scene.objects:
        if obj.type in {'LIGHT', 'MESH'} and obj != master:
            obj.hide_render = True
    master.hide_render = False
    # Keep tiny emissive texels visible without building area-light samples
    # for every triangle in the otherwise non-emissive suit.
    master.data.materials[0].cycles.emission_sampling = 'NONE'
    scene.frame_set(1)
    scene.cycles.time_limit = 0
    scene.cycles.max_bounces = 2
    scene.cycles.diffuse_bounces = 1
    scene.cycles.glossy_bounces = 1
    scene.cycles.caustics_reflective = False
    scene.cycles.caustics_refractive = False
    scene.cycles.seed = 27
    scene.render.use_persistent_data = True
    scene.render.resolution_x = round(height * 0.59)
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.film_transparent = False
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.world = bpy.data.worlds.new('Steel blue studio')
    scene.world.color = (0.20, 0.24, 0.34)
    bpy.ops.mesh.primitive_plane_add(size=140, location=(0, 0, -0.004))
    floor = bpy.context.object
    mat = bpy.data.materials.new('Matte slate')
    mat.diffuse_color = (0.12, 0.16, 0.24, 1)
    mat.roughness = 0.88
    floor.data.materials.append(mat)
    bpy.ops.object.camera_add()
    camera = bpy.context.object
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = 2.00
    scene.camera = camera
    target = Vector((0, 0, 0.91))
    lights = []
    for point, color, power, size in [
        ((-2.3, -2.7, 3.6), (1.0, 0.92, 0.84), 360, 2.0),
        ((2.4, 1.6, 2.9), (0.48, 0.73, 1.0), 610, 1.65),
        ((1, -3.1, 1.6), (0.78, 0.9, 1.0), 130, 2.5),
    ]:
        bpy.ops.object.light_add(type='AREA')
        lamp = bpy.context.object
        lamp.data.color = color
        lamp.data.energy = power
        lamp.data.size = size
        lights.append((lamp, point))

    def pose(degrees):
        angle = radians(degrees or 0)
        # Rotate the lights with the camera for equal lighting at all angles.
        def place(obj, x, y, z):
            obj.location = (x * cos(angle) - y * sin(angle), x * sin(angle) + y * cos(angle), z)
            aim(obj, target)
        if degrees is None:
            camera.location = (0, 0, 6)
            camera.rotation_euler = (0, 0, 0)
            camera.data.ortho_scale = 1.55
        else:
            camera.data.ortho_scale = 2.0
            place(camera, 0, -6, 1.23)
        for lamp, point in lights:
            place(lamp, *point)
    return pose


def main(argv):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--blend', type=Path, help='Open this master when running via the bpy module')
    parser.add_argument('--threads', type=int, help='Maximum threads for a shared CPU host')
    parser.add_argument('--device', default='auto',
                        choices=['auto', 'cpu', 'gpu', *(d.lower() for d in BACKENDS)])
    parser.add_argument('--probe-only', action='store_true',
                        help='Test the selected backend using the active camera, then exit')
    parser.add_argument('--view', default='all', choices=['all', *VIEWS])
    parser.add_argument('--height', type=int, default=512)
    parser.add_argument('--output-dir', type=Path, default=Path('renders'))
    args = parser.parse_args(argv)
    if args.blend:
        bpy.ops.wm.open_mainfile(filepath=str(args.blend.resolve()))
    scene = bpy.context.scene
    if args.threads:
        scene.render.threads_mode = 'FIXED'
        scene.render.threads = args.threads
    if bpy.app.version_cycle != 'release':
        raise RuntimeError('A stable Blender release is required for these renders')
    backend, devices = configure_cycles(scene, args.device)
    print('Selected Cycles backend:', backend, devices, flush=True)
    if not args.probe_only or not scene.camera:
        pose = studio(scene, args.height)
        pose(0)
    elapsed = probe(scene, backend)
    settings = scene.cycles
    report = dict(blender=bpy.app.version_string, requested=args.device,
                  backend=backend, devices=devices, probe_seconds=elapsed,
                  max_samples=settings.samples, adaptive=settings.use_adaptive_sampling,
                  noise_threshold=round(settings.adaptive_threshold, 5),
                  min_samples=settings.adaptive_min_samples,
                  denoiser=settings.denoiser if settings.use_denoising else None,
                  denoiser_gpu_requested=settings.denoising_use_gpu,
                  resolution=[scene.render.resolution_x, scene.render.resolution_y], renders={})
    print(json.dumps(report, indent=2), flush=True)
    if args.probe_only:
        return
    output = args.output_dir.resolve()
    output.mkdir(exist_ok=True, parents=True)
    for view, angle in VIEWS.items():
        if args.view not in ('all', view):
            continue
        pose(angle)
        scene.render.filepath = str(output / f'Volt-{view}.png')
        start = perf_counter()
        result = bpy.ops.render.render(write_still=True)
        if 'FINISHED' not in result or not Path(scene.render.filepath).is_file():
            raise RuntimeError(f'Failed to render {view}')
        report['renders'][view] = dict(degrees=angle, elevation=90 if angle is None else 3, seconds=round(perf_counter() - start, 2))
    manifest = output / 'Volt-renders.json'
    manifest.write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
    print(manifest.read_text(), flush=True)


if __name__ == '__main__':
    args = sys.argv[1:] if Path(sys.argv[0]).name == 'render.py' else []
    main(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else args)
