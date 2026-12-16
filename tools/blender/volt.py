"""Build Volt. Run from repository root with Blender in background mode.

The editable high resolution mesh and both in-game LODs share a 19-bone
armature. All measurements are in metres except the hand-traced profiles,
which are in pixels from the orthographic texture sheets.
"""
from pathlib import Path
from math import cos, sin, tau, exp
import json
import struct
import subprocess
import sys

import bpy
from mathutils import Quaternion

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
from volt_materials import master_finish, volt_material
from render import configure_cycles

SCALE = 1.82 / (930 - 38)
SIDES = [(1, 'L'), (-1, 'R')]


def position(x, y, depth):
    # Convert from sheet (x, down, forward) to Blender (+X, -Z, -Y).
    return (x * SCALE, -depth * SCALE, (930 - y) * SCALE)


def skeleton():
    data = bpy.data.armatures.new('Volt skeleton')
    rig = bpy.data.objects.new('VoltRig', data)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')

    def bone(name, a, b, parent=None):
        joint = data.edit_bones.new(name)
        # Joint pivots specified in glTF coordinates.
        joint.head = a[0], -a[2], a[1]
        joint.tail = b[0], -b[2], b[1]
        if parent:
            joint.parent = data.edit_bones[parent]
            joint.use_connect = (joint.parent.tail - joint.head).length < 1e-5

    bone('Hips', (0, 1, 0), (0, 1.1, 0))
    bone('Spine', (0, 1.1, 0), (0, 1.285, 0), 'Hips')
    bone('Chest', (0, 1.285, 0), (0, 1.52, 0), 'Spine')
    bone('Neck', (0, 1.52, 0), (0, 1.59, 0), 'Chest')
    bone('Head', (0, 1.59, 0), (0, 1.81, 0), 'Neck')
    for s, side in SIDES:
        shoulder = (.193*s, 1.43, 0)
        elbow = (.248*s, 1.21, -.01)
        wrist = (.317*s, 1, .009)
        knee = (.115*s, .573, .026)
        ankle = (.125*s, .132, 0)
        toes = (.125*s, .054, .122)
        bone('UpperArm'+side, shoulder, elbow, 'Chest')
        bone('Forearm'+side, elbow, wrist, 'UpperArm'+side)
        bone('Hand'+side, wrist, (.322*s, .832, .017), 'Forearm'+side)
        bone('Thigh'+side, (.09*s, 1, 0), knee, 'Hips')
        bone('Shin'+side, knee, ankle, 'Thigh'+side)
        bone('Foot'+side, ankle, toes, 'Shin'+side)
        bone('Toe'+side, toes, (.125*s, .05, .189), 'Foot'+side)
    bpy.ops.object.mode_set(mode='OBJECT')
    data.display_type = 'STICK'
    return rig


def surface(name, color, metal, rough, emission=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes['Principled BSDF'].inputs
    shader['Base Color'].default_value = (*color, 1)
    shader['Metallic'].default_value = metal
    shader['Roughness'].default_value = rough
    if emission:
        shader['Emission Color'].default_value = (*color, 1)
        shader['Emission Strength'].default_value = emission
    return mat


def weights(y, chain):
    """Interpolate across flexible regions, rigid-weight all plate interiors."""
    current = chain[0]
    for start, stop, target in chain[1:]:
        if y < start:
            break
        if y < stop:
            t = (y - start) / (stop - start)
            return {current: 1-t, target: t}
        current = target
    return {current: 1.0}


def curve(v, exponent):
    return (1 if v >= 0 else -1) * abs(v)**exponent


class Builder:
    """Build closed ring strips with continuous weights and split UV loops."""
    def __init__(self, rings, details=True):
        self.rings = rings
        self.details = details
        self.points = []
        self.groups = []
        self.polys = []
        self.uvs = []
        self.indices = []

    def vertex(self, x, y, z, weight):
        self.points.append(position(x, y, z))
        self.groups.append(weight if isinstance(weight, dict) else {weight: 1.0})
        return len(self.points)-1

    def face(self, indices, mat, uv=None):
        self.polys.append(indices)
        self.uvs.extend(uv or [(0, 0)]*len(indices))
        self.indices.append(mat)

    def shell(self, rows, chain, side=1, center=None, exponent=.85,
              material=0, sculpt=None, count=None, seam=.63, slope=0):
        # Each row is y, x offset, half width, back/front depths and
        # optional side-view y, x and half width of that row in profile.
        n = count or self.rings
        prev = None
        for y, cx, rx, back, front, *profile in rows:
            row = []
            for i in range(n):
                angle = tau*i/n
                dx = curve(sin(angle), exponent)
                dz = curve(cos(angle), exponent)
                z = (back + front + (front-back)*dz)/2
                x = (center(y) if center else cx)*side + rx*dx
                if sculpt:
                    z += sculpt(x, y, z)
                w = weights(y, chain) if isinstance(chain, list) else chain
                if isinstance(chain, list) and chain[0].startswith('Thigh') and y > 865:
                    w = weights(z, ['Foot'+chain[0][-1], (37, 81, 'Toe'+chain[0][-1])])
                height = y + rx*dx*side*slope
                index = self.vertex(x, height, z, w)
                u = side*cx + .94*rx*dx
                front_uv = ((194+u)/1024, 1-height/1024)
                back_uv = ((578-u)/1024, 1-height/1024)
                if profile:
                    py, px, pr = profile
                    side_uv = ((768+px+pr*dz)/1024, 1-py/1024)
                else:
                    side_uv = None
                row.append((index, front_uv, back_uv, side_uv))
            if prev:
                for i in range(n):
                    j = (i+1) % n
                    quad = [prev[i], row[i], row[j], prev[j]]
                    nz = cos(tau*(i+.5)/n)
                    slot = 3 if abs(nz) < seam and all(v[3] for v in quad) else (1 if nz > 0 else 2)
                    self.face([v[0] for v in quad], material, [v[slot] for v in quad])
            else:
                self.face([v[0] for v in row], material or 1)
            prev = row
        self.face([v[0] for v in reversed(prev)], material or 1)

    def strap(self, anchor, radius, band, bone, side, slope, center=None):
        """Raised fabric fastening band, tapered under the skin at its edges."""
        x, y, z = anchor
        rx, rz = radius
        rows = []
        for dy, inset in [(-.5, 4), (-.38, 0), (.38, 0), (.5, 4)]:
            rows.append((y+dy*band, x, rx-inset, z-rz+inset, z+rz-inset))
        self.shell(rows, bone, side, center, exponent=.75, count=16, slope=slope)

    def pad(self, anchor, width, height, depth, bone, mat=1, rim=.24):
        # Chamfered rectangles. Only solid-color finishes are used on rims.
        x, y, z = anchor
        rows = []
        for ty, factor in [(-1,1-rim), (-.78,1), (.78,1), (1,1-rim)]:
            d = .5*depth*factor
            rows.append((y + ty*height*.5, x, width*.5*factor, z-d, z+d))
        self.shell(rows, bone, exponent=.32, material=mat, count=8)

    def plate(self, outline, ridge, chain, side=1, rear=False, depth=8,
              offset=0, edge=3, face=0):
        """Closed armor insert. Trace the perimeter and high point in sheet units.

        The cut edge wraps around to a dark gasket inside the body. Keep UVs
        registered to the turnaround even on the bevel and across bent knees.
        """
        direction = -1 if rear else 1
        cx, cy, cz = ridge
        # Folded or degenerate triangles disappear with backface culling.
        areas = [(a[0]-cx)*(b[1]-cy) - (a[1]-cy)*(b[0]-cx) for a, b in
                 zip(outline, outline[1:] + outline[:1])]
        if min(areas) <= 0 <= max(areas):
            raise ValueError(f'Invalid plate perimeter at {ridge}')
        if areas[0] * direction * side > 0:
            outline = outline[::-1]

        def point(x, y, z):
            influence = weights(y, chain) if isinstance(chain, list) else chain
            index = self.vertex(x*side, y, z*direction, influence)
            u = (578 if rear else 194) + direction*side*(x + offset)
            return index, (u/1024, 1-y/1024)

        def polygon(vertices, material):
            self.face([v[0] for v in vertices], material,
                      [v[1] for v in vertices] if material == 0 else None)

        previous = None
        for inset, recess, material in [(0, depth, 1), (0, 1.6, 1),
                                         (.065, .3, edge), (.15, 0, face)]:
            row = [point(x + inset*(cx-x), y + inset*(cy-y),
                         z + inset*(cz-z) - recess) for x, y, z in outline]
            if previous is None:
                polygon(row[::-1], 1)
            else:
                for i in range(len(row)):
                    polygon([previous[i-1], previous[i], row[i], row[i-1]], material)
            previous = row
        peak = point(cx, cy, cz)
        for i in range(len(row)):
            polygon([row[i-1], row[i], peak], face)

    def disk(self, anchor, radius, thickness, side, bone, mat, facets=12):
        """Axial hardware for the circular housings on either side."""
        x, y, z = anchor
        previous = None
        for d, r in [(-.5,.86),(-.35,1),(.35,1),(.5,.86)]:
            row = []
            for i in range(facets):
                a = tau*i/facets
                row.append(self.vertex(x + d*thickness*side, y + r*radius*cos(a),
                                       z + side*r*radius*sin(a), bone))
            if previous:
                for i in range(facets):
                    j = (i+1)%facets
                    self.face([previous[i], row[i], row[j], previous[j]], mat)
            else:
                self.face(row, mat)
            previous = row
        self.face(previous[::-1], mat)

    def build(self, name, rig, materials):
        data = bpy.data.meshes.new(name)
        data.from_pydata(self.points, [], self.polys)
        for mat in materials:
            data.materials.append(mat)
        uv = data.uv_layers.new(name='Volt_UV')
        for loop, coord in zip(uv.data, self.uvs):
            loop.uv = coord
        for p, index in zip(data.polygons, self.indices):
            p.material_index = index
            p.use_smooth = len(p.vertices) == 4
        data.update()
        if data.validate():
            raise ValueError('Invalid mesh data in '+name)
        obj = bpy.data.objects.new(name, data)
        bpy.context.collection.objects.link(obj)
        if rig:
            obj.parent = rig
            groups = {b.name: obj.vertex_groups.new(name=b.name) for b in rig.data.bones}
            for i, influences in enumerate(self.groups):
                assert abs(sum(influences.values())-1) < 1e-5
                for group, amount in influences.items():
                    if amount:
                        groups[group].add([i], amount, 'REPLACE')
            obj.modifiers.new('Volt skin', 'ARMATURE').object = rig
        return obj


def face_depth(x, y, z, details):
    if z < 0:
        return 0
    nose = 9 * exp(-((x/7.5)**2 + ((y-123)/11)**2))
    sockets = -3.5 * exp(-(((abs(x)-15)/8)**2 + ((y-104)/5)**2))
    cheeks = 3 * exp(-(((abs(x)-19)/9)**2 + ((y-114)/7)**2))
    if not details:
        return nose + sockets + cheeks
    brow = 2.0 * exp(-(((abs(x)-15)/12)**2 + ((y-98)/4)**2))
    lips = 2.3 * exp(-((x/11)**2 + ((y-134)/4)**2))
    bridge = 3.2 * exp(-((x/5)**2 + ((y-111)/12)**2))
    return nose + sockets + cheeks + brow + lips + bridge


def visor(body):
    """A thin, separately shaded clear shield above the exposed face."""
    prev = None
    for y, hw, front, edge in [(85,41,73,27),(89,42,75,26),(108,41,76,27),
                               (122,39,74,27),(131,32,70,33)]:
        row = []
        for i in range(17):
            t = (i-8)/8
            row.append(body.vertex(t*hw, y - max(0, y-112)*.55*t*t,
                                   front - (front-edge)*t*t, 'Head'))
        if prev:
            for i in range(16):
                body.face([prev[i], row[i], row[i+1], prev[i+1]], 5)
        prev = row


def helmet(body):
    body.shell([
        (38,0,9,-7,17,47,185,12), (41,0,20,-18,30,50,185,25),
        (48,0,29,-34,46,58,183,38), (60,0,42,-46,58,68,185,50),
        (76,0,49,-53,68,82,186,61), (85,0,51,-55,70,96,186,63),
        (93,0,51,-55,62,105,184,62), (104,0,50,-54,57,116,185,56),
        (114,0,46,-49,56,127,186,55), (123,0,43,-43,56,137,190,50),
        (132,0,40,-38,56,147,192,47), (139,0,32,-18,57,153,193,41),
        (151,0,22,13,57,166,208,24), (156,0,10,28,50,173,218,12),
    ], 'Head', exponent=.96, sculpt=lambda x, y, z: face_depth(x, y, z, body.details),
       seam=.42)
    body.shell([(128,0,30,-36,27),(144,0,34,-36,36),(154,0,39,-41,45),
                (164,0,42,-44,40),(186,0,43,-43,45),(202,0,39,-43,43)],
               ['Neck', (161,184,'Chest')])
    if body.details:
        visor(body)
        # Crown, brow and side latches surround the existing clear shield.
        body.plate([(-14,56,53), (14,56,53), (10,74,70), (-10,74,70)],
                   (0,65,67), 'Head', edge=1)
        for s, _ in SIDES:
            body.plate([(12,45,38),(21,50,38),(24,63,55),(15,77,68),
                        (10,74,70),(13,62,60)], (17,63,62), 'Head', s)
            body.plate([(27,72,60),(40,66,34),(49,78,23),(48,90,34),
                        (38,83,50),(25,88,66)], (37,79,56), 'Head', s, edge=1)
            body.plate([(13,56,40),(28,57,32),(43,77,28),(41,94,36),
                        (20,85,55),(12,73,51)], (26,73,48), 'Head', s, rear=True)
            body.disk((48*s,102,-2),19,9,s,'Head',1)
            body.disk((52*s,102,-2),16,4,s,'Head',3)
            body.disk((54*s,102,-2),12,3,s,'Head',1)
            body.disk((56*s,102,-2),7,2,s,'Head',4)
            body.disk((57*s,102,-2),5.2,2,s,'Head',1)
        body.pad((0,80,69),21,12,7,'Head')
        body.pad((0,79,73),12,3,2,'Head',4)
        body.pad((0,147,55),18,8,6,'Head',1)
        body.pad((0,146,58),9,2,2,'Head',3)


def vest(body):
    body.shell([
        (158,0,20,-21,24), (164,0,43,-39,39), (178,0,74,-46,47),
        (196,0,87,-57,54), (216,0,88,-60,61), (237,0,84,-62,68),
        (255,0,80,-65,69), (271,0,78,-62,63), (289,0,72,-58,58),
        (304,0,68,-52,55), (316,0,61,-47,49), (343,0,64,-46,50),
        (352,0,71,-50,53), (384,0,74,-52,55), (405,0,75,-49,46),
        (427,0,77,-47,46), (444,0,76,-51,45), (468,0,60,-45,40),
        (481,0,37,-27,27), (484,0,6,-10,9),
    ], ['Chest',(275,319,'Spine'),(337,369,'Hips')], exponent=.82)
    if not body.details:
        return
    # Raised front and back energy strips, rear plate and belt hardware.
    body.plate([(-28,206,58),(28,206,58),(23,230,67),(-23,230,67)],
               (0,222,71), 'Chest', depth=11)
    body.plate([(-19,239,68),(19,239,68),(27,252,68),(17,264,69),
                (-17,264,69),(-27,252,68)], (0,251,75), 'Chest', edge=1)
    body.pad((0,254,74),34,12,6,'Chest',1)
    body.pad((0,254,77),24,4,3,'Chest',4)
    body.shell([(181,0,18,-52,-42),(194,0,32,-69,-43),(220,0,36,-76,-52),
                (263,0,31,-75,-51),(287,0,21,-67,-46),(306,0,14,-59,-40)],
               'Chest', exponent=.52)
    body.plate([(-24,208,75),(24,208,75),(13,248,79),(0,256,80),
                (-13,248,79)], (0,222,84), 'Chest', rear=True, depth=12)
    body.plate([(-10,218,84),(10,218,84),(0,237,84)],
               (0,224,86), 'Chest', rear=True, depth=4, edge=1)
    body.pad((0,289,-68),18,11,7,'Chest')
    body.pad((0,289,-72),11,3,3,'Chest',4)
    body.strap((0,370,1), (78,56), 24, 'Hips', 1, 0)
    body.pad((0,370,54),29,25,8,'Hips',3)
    body.pad((0,370,59),18,16,3,'Hips',1)
    for s, _ in SIDES:
        body.plate([(28,204,57),(48,191,49),(63,209,47),(54,226,60),
                    (39,234,65),(24,228,68)], (43,215,65), 'Chest', s)
        body.plate([(39,240,66),(62,227,52),(68,245,48),(51,269,56),
                    (45,267,60)], (55,245,64), 'Chest', s)
        body.plate([(11,268,68),(27,261,66),(38,276,60),(23,303,56),
                    (9,298,60)], (21,280,68), ['Chest',(275,319,'Spine')], s)
        body.plate([(27,214,74),(40,194,60),(60,205,51),(57,228,57),
                    (40,241,66),(29,234,75)], (42,220,70), 'Chest', s, rear=True)
        body.plate([(26,227,76),(42,244,66),(26,302,56),(14,301,65),
                    (15,266,76)], (26,259,76), 'Chest', s, rear=True)
        for x, z in [(48,43),(78,16),(78,-17),(47,-48)]:
            body.shell([(347,x,9,z-10,z+10),(352,x,12,z-14,z+14),
                        (399,x,12,z-14,z+14),(406,x,10,z-12,z+12)],
                       'Hips',s,exponent=.34,count=12)
            body.pad((s*x,367,z+13),13,26,4,'Hips',1)
            body.pad((s*x,374,z+15),5,7,3,'Hips',2)
        body.plate([(48,158,27),(69,165,22),(55,205,53),(36,199,56)],
                   (52,183,50), 'Chest', s, depth=17)
        body.pad((s*52,183,50),15,9,5,'Chest',1)
        body.pad((s*52,184,53),10,3,2,'Chest',2)


def lower_body(body, s, side):
    thigh, shin, foot = (part+side for part in ('Thigh', 'Shin', 'Foot'))

    def center(y):
        # Relax the wide presentation stance around the knee and ankle pivots.
        if y < 649:
            return 44 + 12*(y-440)/209
        return 56 + 5*min(1, (y-649)/216)

    body.shell([
        (400,37,26,-35,33,413,179,49), (418,39,36,-47,45,433,177,50),
        (434,40,40,-56,48,448,177,51), (470,49,44,-57,54,484,184,51),
        (490,53,46,-55,55,506,184,49), (515,58,43,-51,55,530,183,49),
        (535,61,41,-46,53,550,181,48), (560,60,39,-41,49,576,181,46),
        (581,61,38,-37,47,598,181,39), (594,61,34,-33,46,610,181,35),
        (615,65,31,-32,53,630,181,38), (629,66,33,-34,57,646,181,40),
        (641,67,33,-35,60,663,181,43), (659,70,27,-30,52,676,177,41),
        (670,72,27,-31,46,687,172,40), (684,74,33,-38,45,702,168,40),
        (710,75,37,-50,41,729,161,37), (730,76,34,-48,36,751,159,34),
        (752,78,25,-41,32,772,160,29), (774,79,21,-34,28,795,161,25),
        (794,80,19,-29,25,819,161,23), (811,81,19,-27,23,830,161,22),
        (819,82,25,-34,32,840,165,30), (838,82,24,-34,34,861,165,31),
        (849,83,20,-32,27,878,165,28), (862,84,23,-33,37,890,169,29),
        (875,85,26,-36,53,904,177,39), (888,86,30,-41,70,915,184,49),
        (900,88,31,-41,86,928,189,52), (907,89,33,-41,90,934,192,55),
        (914,89,34,-41,94,941,192,56), (925,89,35,-42,94,952,192,57),
        (930,89,33,-39,91,958,192,56),
    ], [thigh, (615,668,shin), (836,881,foot)], s, center, exponent=.79)
    if not body.details:
        return
    # The thigh shell stops at the cinch straps. The flexible cup follows
    # both bones, while the greave stays rigid on the shin.
    body.plate([(52,451,54),(66,437,47),(76,446,40),(85,483,37),
                (56,487,57)], (66,465,57), thigh, s, offset=4)
    body.plate([(62,550,51),(83,541,41),(84,582,36),(59,578,51)],
               (72,563,51), thigh, s, offset=8)
    body.plate([(40,625,54),(46,614,56),(67,615,54),(74,635,56),
                (64,673,48),(49,673,49),(38,644,54)],
               (56,638,69), [thigh,(615,668,shin)], s, offset=12, depth=12)
    body.plate([(37,673,40),(49,686,48),(68,686,48),(78,673,39),
                (73,750,30),(68,806,26),(50,806,26),(44,748,32)],
               (58,716,49), shin, s, offset=18, depth=10)
    body.plate([(76,685,39),(88,681,24),(94,710,13),(90,734,19),
                (75,751,29)], (84,714,36), shin, s, offset=17)
    body.pad((s*57,692,49),21,12,6,shin)
    body.pad((s*57,692,52),14,5,2,shin,4)
    body.plate([(42,685,38),(74,685,38),(82,708,44),(71,770,34),
                (52,770,35),(37,710,45)], (58,720,55), shin, s, rear=True, offset=17)
    # Distinct thigh pouches, paired fastening bands, hinge and boot treads.
    body.shell([(454,102,8,-15,16,466,184,17),(461,104,11,-23,27,475,184,20),
                (485,105,12,-24,28,498,184,21),(547,108,12,-24,28,564,184,20),
                (555,108,8,-19,20,575,184,18)],thigh,s,
               center=lambda y: 94 + (y-454)*.052,exponent=.32,count=12)
    body.pad((s*107,484,4),5,31,21,thigh)
    body.pad((s*110,481,4),3,12,4,thigh,4)
    for y in (496,539):
        body.strap((54 if y == 496 else 61, y, 1 if y == 496 else 4),
                   (48,58) if y == 496 else (43,53), 18, thigh, s, -.32, center)
        body.pad((s*74,y,38),11,15,12,thigh,3)
        body.pad((s*74,y,44),6,9,4,thigh)
    body.disk((s*87,642,6),15,7,s,shin,1)
    body.disk((s*91,642,6),11,4,s,shin,3)
    body.disk((s*93,642,6),7,3,s,shin,1,8)
    body.strap((82,829,0), (27,36), 22, shin, s, 0, center)
    body.pad((s*61,829,-33),19,16,7,shin)
    body.pad((s*61,829,-36),12,4,3,shin,4)
    for i in range(7):
        z = i*19-31
        body.pad((s*61,926,z),67,7,14,weights(z, [foot,(37,81,'Toe'+side)]))


def arms(body, s, side):
    upper, lower, hand = (part+side for part in ('UpperArm', 'Forearm', 'Hand'))
    body.shell([
        (178,96,6,-10,14,192,166,8), (189,95,20,-23,25,200,166,27),
        (204,94,33,-36,38,212,166,40), (220,97,36,-42,44,230,166,42),
        (240,98,37,-42,42,250,165,41), (249,98,30,-35,34,268,166,36),
        (262,100,26,-28,27,279,166,29), (277,102,28,-31,26,294,166,29),
        (293,106,24,-28,22,311,168,25), (305,110,24,-28,20,324,170,22),
        (319,114,21,-26,17,334,173,21), (337,121,21,-26,17,348,176,20),
        (351,132,27,-28,22), (371,137,26,-25,22), (385,143,23,-21,22),
        (409,153,16,-16,20), (420,156,17,-16,22), (432,158,16,-13,21),
        (442,157,14,-10,20),
    ], [upper, (310,354,lower), (424,448,hand)], s)
    body.shell([
        (435,156,12,-9,18), (449,157,14,-12,24), (460,157,16,-14,28),
        (473,158,17,-13,29), (480,158,13,-8,25), (485,159,9,-5,22),
    ], hand, s)
    # Four curved fingers next to one opposing thumb. Shell centers follow
    # the palm plane instead of spreading the fingers across its width.
    for i, length in enumerate((35,43,45,39)):
        z = -7+10*i
        body.shell([
            (470,161,7,z-5,z+5), (480,161,7,z-5,z+5),
            (491,161,6,z-4,z+5), (482+.65*length,158,5.7,z-4,z+4),
            (482+length,152,5,z-3,z+4), (485+length,152,3,z-2,z+2),
        ], hand, s, material=1, count=8 if body.details else 5)
        if body.details:
            body.pad((s*167,479,z),5,11,7,hand,2)
            body.pad((s*165,493,z),4,8,6,hand,3)
    body.shell([(455,149,6,10,23),(470,143,7,15,28),(485,137,6,18,30),
                (498,136,5,20,29),(502,136,3,21,26)],
               hand,s,material=1,count=8)
    if body.details:
        # Three separately modeled layers leave the shoulder seam and
        # the small diagonal light channel visible in profile.
        body.strap((104,293,-3), (29,30), 19, upper, s, -.41)
        body.strap((157,430,3), (19,20), 16, lower, s, -.24)
        body.plate([(87,188,26),(97,179,18),(112,189,20),(122,206,28),
                    (98,211,44),(86,204,40)], (102,196,40), upper, s)
        body.plate([(80,207,35),(91,197,36),(109,201,33),(124,211,30),
                    (135,237,15),(130,244,24),(114,229,45),(87,219,43)],
                   (105,213,48), upper, s, edge=1, depth=10)
        body.plate([(79,207,36),(95,184,27),(115,192,22),(131,221,19),
                    (132,241,20),(112,229,42),(88,222,44)],
                   (104,209,45), upper, s, rear=True)
        body.plate([(103,226,45),(108,226,45),(118,245,34),(114,245,39)],
                   (110,235,45), upper, s, edge=1, face=4, depth=5)
        body.plate([(131,347,24),(141,332,14),(156,355,15),(154,376,21),
                    (138,385,27),(130,367,25)], (143,362,28),
                   [upper,(310,354,lower)], s)
        body.plate([(142,384,24),(157,372,18),(170,425,18),(157,430,24),
                    (151,423,23)], (157,401,25), lower, s, edge=1)
        body.plate([(129,348,30),(148,349,23),(161,380,18),(164,421,18),
                    (151,418,19),(131,376,28)], (147,371,29), lower, s, rear=True)
        body.plate([(154,446,25),(164,448,23),(170,474,20),(160,477,29)],
                   (163,462,31), hand, s, edge=1)
        body.pad((s*171,461,7),6,23,26,hand,2)
        body.pad((s*164,398,2),11,38,17,lower,1)
        body.pad((s*169,395,2),4,25,4,lower,4)
        body.pad((s*129,234,5),8,34,27,upper,1)
        body.pad((s*133,229,5),5,21,18,upper,2)


def build_character(rig, materials, name, rings, details=True):
    mesh = Builder(rings, details)
    helmet(mesh)
    vest(mesh)
    for s, side in SIDES:
        lower_body(mesh,s,side)
        arms(mesh,s,side)
    return mesh.build(name, rig, materials)


def validate(glb):
    data = glb.read_bytes()
    assert data[:4] == b'glTF'
    size = struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:20+size])
    assert len(doc['skins'][0]['joints']) == 19
    assert len(doc['images']) == 4
    shell = next(mat for mat in doc['materials'] if mat['name'].startswith('Volt |'))
    pbr = shell['pbrMetallicRoughness']
    assert pbr['baseColorTexture'] and shell['normalTexture'] and shell['emissiveTexture']
    assert shell['occlusionTexture']['index'] == pbr['metallicRoughnessTexture']['index']
    assert {node['name'] for node in doc['nodes']} >= {'Volt_LOD0', 'Volt_LOD1', 'COL_Volt'}
    for mesh in doc['meshes']:
        triangles = sum(doc['accessors'][p['indices']]['count']//3 for p in mesh['primitives'])
        print(mesh['name'], triangles, 'triangles')
        if mesh['name'].startswith('Volt_LOD'):
            for prim in mesh['primitives']:
                assert {'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0'} <= prim['attributes'].keys()
    print('GLB bytes', len(data))



def animation_takes(rig):
    """Bake the same solver used by the game, leaving the bind pose active."""
    result = subprocess.run(['node', str(HERE/'motion.mjs')], cwd=ROOT, check=True,
                            stdout=subprocess.PIPE, text=True)
    takes = json.loads(result.stdout)
    scene = bpy.context.scene
    scene.render.fps = 30
    scene.frame_end = max(map(len, takes.values()))
    for name, samples in takes.items():
        last_state = None
        for frame, sample in enumerate(samples, start=1):
            for key, (x,y,z,w) in sample['rotations'].items():
                bone = rig.pose.bones[key]
                rotation = Quaternion((w,x,y,z))
                if rotation.dot(bone.rotation_quaternion) < 0:
                    rotation.negate()
                bone.rotation_quaternion = rotation
                bone.keyframe_insert('rotation_quaternion', frame=frame, group=key)
            hips = rig.pose.bones['Hips']
            hips.location = sample['offset']
            hips.keyframe_insert('location', frame=frame, group='Hips')
            action = rig.animation_data.action
            if last_state != sample['state']:
                last_state = sample['state']
                action.pose_markers.new(last_state).frame = frame
        action.name = name
        action.use_fake_user = True
        rig.animation_data_clear()
        for bone in rig.pose.bones:
            bone.rotation_quaternion = (1,0,0,0)
            bone.location = (0,0,0)
    scene.frame_set(1)


def refine_armor(master):
    # Retain the editable control mesh and a lightweight interactive preview.
    tree = bpy.data.node_groups.new('Volt | Armor refinement', 'GeometryNodeTree')
    for direction in ('INPUT', 'OUTPUT'):
        tree.interface.new_socket(name='Geometry', in_out=direction, socket_type='NodeSocketGeometry')
    def node(kind, x, y):
        n = tree.nodes.new(kind)
        n.location = (x, y)
        return n
    source = node('NodeGroupInput', -420, 120)
    viewport = node('GeometryNodeIsViewport', -420, -50)
    switch = node('GeometryNodeSwitch', -190, -50)
    switch.input_type = 'INT'
    switch.inputs['True'].default_value = 1
    switch.inputs['False'].default_value = 2
    sub = node('GeometryNodeSubdivisionSurface', 40, 120)
    output = node('NodeGroupOutput', 280, 120)
    tree.links.new(source.outputs['Geometry'], sub.inputs['Mesh'])
    tree.links.new(viewport.outputs[0], switch.inputs['Switch'])
    tree.links.new(switch.outputs[0], sub.inputs['Level'])
    tree.links.new(sub.outputs['Mesh'], output.inputs['Geometry'])
    master.modifiers.new('Non-destructive armor finish', 'NODES').node_group = tree


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    scene = bpy.context.scene
    configure_cycles(scene)
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = 2
    rig = skeleton()
    materials = [
        volt_material(),
        surface('Graphite rubber', (.013,.014,.022), .02, .76),
        surface('Red lacquer', (.53,.018,.023), .09, .35),
        surface('Titanium', (.19,.21,.24), .85, .31),
        surface('Cyan status light', (.028,.82,1), .08, .26, 3.5),
        surface('Coated visor', (.075,.22,.35), .2, .19),
    ]
    visor_material = materials[-1]
    visor_material.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = .10
    visor_material.surface_render_method = 'BLENDED'
    for mat in materials:
        mat.use_backface_culling = True
    main = build_character(rig, materials, 'Volt_Master', 40)
    refine_armor(main)
    near = build_character(rig, materials, 'Volt_LOD0', 24)
    far = build_character(rig, materials, 'Volt_LOD1', 12, False)
    hull = Builder(10)
    hull.shell([(38,0,26,-32,32),(134,0,98,-88,88),
                (786,0,98,-88,88),(930,0,77,-67,78)], None, material=1)
    collider = hull.build('COL_Volt', None, materials)
    collider.display_type = 'WIRE'
    collider['purpose'] = 'player collision'
    main.select_set(False)
    for obj in (rig, near, far, collider):
        obj.select_set(True)
    path = ROOT/'public'/'volt.glb'
    bpy.ops.export_scene.gltf(
        filepath=str(path), export_format='GLB', use_selection=True,
        export_animations=False, export_skins=True, export_image_format='AUTO',
        export_extras=True, export_yup=True, export_materials='EXPORT',
    )
    validate(path)
    master_finish(materials[0])
    animation_takes(rig)
    for obj in (near, far, collider):
        obj.hide_render = obj.hide_viewport = True
        obj.select_set(False)
    rig.select_set(False)
    main.select_set(True)
    bpy.context.view_layer.objects.active = main
    out = Path(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv else ROOT.parent/'Volt.blend'
    bpy.ops.wm.save_as_mainfile(filepath=str(out.resolve()), compress=True)


if __name__ == '__main__':
    build()
