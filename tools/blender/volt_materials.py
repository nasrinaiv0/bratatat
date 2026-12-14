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
    metallic = (0.09 + plate * 0.66 - paint * 0.43) * (1 - glow) * (1 - skin)
    roughness = 0.83 - 0.37 * plate - 0.08 * paint - 0.29 * skin - 0.18 * glow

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
    orm = np.stack((occlusion, roughness, metallic), axis=-1)
    dy, dx = np.gradient(height)
    relief = 0.82 - 0.74 * skin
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
