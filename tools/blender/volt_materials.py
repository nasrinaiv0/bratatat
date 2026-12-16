"""Bake Volt's procedural surface channels to Blender images with standard glTF packing.

The source views are concept art, not scans. Metal, cavity and relief values
are authored estimates. The contact lighting in Cycles comes from the mesh.
"""
from pathlib import Path

import bpy
import numpy as np


PUBLIC = Path(__file__).resolve().parents[2] / 'public'


def view(filename, width):
    """Read the UV island pixels in Blender's bottom-up order, including the margins."""
    image = bpy.data.images.load(str(PUBLIC / filename))
    if tuple(image.size) != (1536, 1024):
        raise ValueError(f'{filename} must be the 1536 by 1024 turnaround')
    pixels = np.empty((1024, 1536, 4), dtype=np.float32)
    image.pixels.foreach_get(pixels.ravel())
    bpy.data.images.remove(image)
    return pixels[:, :width, :3]


def baked(name, rgb, srgb=False):
    height, width = rgb.shape[:2]
    image = bpy.data.images.new(name, width, height, alpha=False, is_data=not srgb)
    pixels = np.ones((height, width, 4), dtype=np.float32)
    pixels[:, :, :3] = np.clip(rgb, 0, 1)
    image.pixels.foreach_set(pixels.ravel())
    image.update()
    image.pack()
    return image


def ramp(x, low, high):
    t = np.clip((x - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def surface_maps():
    # The front and rear share the first 3/4 of the UV square. The last
    # quarter holds the profile. Bake data channels at half resolution.
    atlas = np.concatenate((view('volt-nova.webp', 768), view('ops-side-a.webp', 256)), axis=1)
    color = atlas.reshape(512, 2, 512, 2, 3).mean(axis=(1, 3))
    r, g, b = np.moveaxis(color, -1, 0)
    v, u = np.mgrid[0:512, 0:512]
    x, y = 2 * u + 1, 1023 - 2 * v

    # Mask skin to the exposed face. This keeps cheek highlights dielectric
    # while the adjacent ear cups and brow guards still reflect the key.
    face = (((x - 194) / 32) ** 2 + ((y - 119) / 32) ** 2 < 1) | (
        (x > 969) & (x < 1016) & (y > 100) & (y < 176))
    skin = face * ramp(r - b, 0.01, 0.13)
    paint = ramp(r - g, 0.055, 0.30) * (1 - skin)
    cyan = ramp(np.minimum(b, g) - r, 0.065, 0.25) * ramp(g, 0.32, 0.77)
    # Include the desaturated hot center inside the cyan emissive strips.
    glow = np.maximum(cyan, ramp(g, 0.7, 0.95) * np.maximum.reduce(
        [np.roll(cyan, i, axis) for axis in (0, 1) for i in (-1, 1)]))
    emission = glow[:, :, None] * np.array([0.12, 0.91, 1.0])
    luma = r * 0.28 + g * 0.58 + b * 0.14
    plate = np.maximum(paint, ramp(luma, 0.16, 0.39)) * (1 - skin)
    # Relief in UV space. The four directions sample successively wider
    # horizons for the occlusion channel around seams and inset plates.
    height = 0.32 * plate + 0.56 * luma + 0.06 * paint
    occlusion = np.ones_like(height)
    for radius in (1, 2, 4):
        horizon = np.maximum.reduce([
            np.roll(height, direction, axis) for axis in (0, 1)
            for direction in (-radius, radius)
        ])
        occlusion -= np.maximum(horizon - height, 0) * (0.26 / radius) * (1 - skin)
    dy, dx = np.gradient(height)
    # Exposed steel glints along the lighter edges of the enamel. Resist
    # turning the whole red finish into a mirror. The undersuit absorbs
    # light and the exposed skin retains a broad, non-metallic highlight.
    wear = ramp(np.hypot(dx, dy), .065, .25) * ramp(luma, .23, .58)
    metal = np.maximum(plate * (1 - paint), wear)
    metallic = (.02 + .84*metal + .10*paint) * (1 - glow) * (1 - skin)
    roughness = .85 - .45*plate - .04*paint - .09*wear - .13*glow
    roughness = roughness * (1 - skin) + .54 * skin
    orm = np.stack((occlusion, roughness, metallic), axis=-1)
    relief = 1.02 - .96 * skin
    normal = np.stack((-dx * relief, -dy * relief, np.ones_like(dx)), axis=-1)
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
    return {
        'BaseColor': baked('Volt_BaseColor', atlas, True),
        'ORM': baked('Volt_OcclusionRoughnessMetallic', orm),
        'Normal': baked('Volt_Normal', 0.5 * normal + 0.5),
        'Emission': baked('Volt_Emission', emission, True),
    }


def volt_material():
    material = bpy.data.materials.new('Volt | graphite weave and red enamel')
    material.use_nodes = True
    nodes = material.node_tree.nodes
    link = material.node_tree.links.new
    bsdf = nodes.get('Principled BSDF')
    bsdf.location = (100, 300)
    nodes.get('Material Output').location = (460, 300)
    textures = {}
    for i, (channel, image) in enumerate(surface_maps().items()):
        node = nodes.new('ShaderNodeTexImage')
        node.image = image
        node.location = (-740, 500 - 330 * i)
        node.label = channel
        textures[channel] = node.outputs['Color']
    link(textures['BaseColor'], bsdf.inputs['Base Color'])
    link(textures['Emission'], bsdf.inputs['Emission Color'])
    bsdf.inputs['Emission Strength'].default_value = 2.2
    normal = nodes.new('ShaderNodeNormalMap')
    normal.location = (-260, -200)
    link(textures['Normal'], normal.inputs['Color'])
    link(normal.outputs[0], bsdf.inputs['Normal'])
    channels = nodes.new('ShaderNodeSeparateColor')
    channels.location = (-390, 160)
    link(textures['ORM'], channels.inputs['Color'])
    link(channels.outputs['Green'], bsdf.inputs['Roughness'])
    link(channels.outputs['Blue'], bsdf.inputs['Metallic'])

    # Standard Blender glTF exporter convention for packed ambient occlusion.
    group = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
    group.interface.new_socket(name='Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    node = nodes.new('ShaderNodeGroup')
    node.node_tree = group
    node.location = (-160, 380)
    link(channels.outputs['Red'], node.inputs['Occlusion'])
    return material


def master_finish(material):
    """High-frequency fabric and finish details for close Cycles shots.

    The packed textures already carry the game-scale relief. Work in UVs so
    the fine weave follows the rig. Fade it out over smooth hard surfaces.
    """
    nodes = material.node_tree.nodes
    link = material.node_tree.links.new
    bsdf = nodes.get('Principled BSDF')
    channels = nodes.get('Separate Color')
    normal = nodes.get('Normal Map')

    def node(kind, x, y):
        item = nodes.new(kind)
        item.location = x, y
        return item

    uv = node('ShaderNodeTexCoord', -1140, -830)
    weave = node('ShaderNodeTexWave', -850, -940)
    weave.label = 'Diagonal graphite twill'
    weave.bands_direction = 'DIAGONAL'
    weave.inputs['Scale'].default_value = 450
    weave.inputs['Distortion'].default_value = .14
    link(uv.outputs['UV'], weave.inputs['Vector'])
    texture = node('ShaderNodeTexNoise', -850, -1360)
    texture.label = 'Paint grain'
    texture.inputs['Scale'].default_value = 810
    texture.inputs['Detail'].default_value = 2
    link(uv.outputs['UV'], texture.inputs['Vector'])
    fabric = node('ShaderNodeMapRange', -500, -620)
    fabric.label = 'Rough fabric mask'
    fabric.inputs['From Min'].default_value = .59
    fabric.inputs['From Max'].default_value = .83
    link(channels.outputs['Green'], fabric.inputs['Value'])
    mixed = node('ShaderNodeMixRGB', -270, -700)
    link(fabric.outputs[0], mixed.inputs['Fac'])
    link(texture.outputs['Fac'], mixed.inputs[1])
    link(weave.outputs['Fac'], mixed.inputs[2])
    bump = node('ShaderNodeBump', -65, -400)
    bump.inputs['Distance'].default_value = .00014
    bump.inputs['Strength'].default_value = .34
    link(mixed.outputs[0], bump.inputs['Height'])
    link(normal.outputs[0], bump.inputs['Normal'])
    link(bump.outputs[0], bsdf.inputs['Normal'])
