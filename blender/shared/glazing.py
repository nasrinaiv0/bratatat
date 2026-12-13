"""Cycles-only building finishes. Add after glTF export.
The matching low-cost interactive material lives in src/rendering/facades.js.
"""
import bpy

def curtain_glass():
    for name in ('Curtain','CityWall'):
        mat=bpy.data.materials.get(name)
        if mat is None:continue
        nodes=mat.node_tree.nodes
        link=mat.node_tree.links.new
        p=nodes.get('Principled BSDF')
        p.location=(510,70)
        nodes.get('Material Output').location=(815,90)
        def node(kind,x,y):
            n=nodes.new('ShaderNode'+kind)
            n.location=(x,y)
            return n
        # Local UVs use one tile per three metres on flat wall panels.
        coords=node('TexCoord',-1260,70)
        trim=node('TexBrick',-1000,390)
        trim.label='Slab edge and recessed mullions'
        trim.offset=0
        trim.squash=1
        link(coords.outputs['UV'],trim.inputs['Vector'])
        for key,value in {'Scale':3,'Mortar Size':.047 if name=='Curtain' else .23,
                          'Mortar Smooth':.13,'Brick Width':1.845,'Row Height':3.51}.items():
            trim.inputs[key].default_value=value
        trim.inputs['Color1'].default_value=(.75,.89,.93,1)
        trim.inputs['Color2'].default_value=(.21,.29,.36,1)
        trim.inputs['Mortar'].default_value=(.16,.18,.19,1) if name=='Curtain' else (.91,.92,.86,1)
        tint=next(n for n in nodes if n.type=='VERTEX_COLOR')
        tint.location=(-730,600)
        shade=node('MixRGB',-396,420)
        shade.blend_type='MULTIPLY'
        shade.inputs[0].default_value=1
        link(tint.outputs[0],shade.inputs[1])
        link(trim.outputs[0],shade.inputs[2])
        link(shade.outputs[0],p.inputs['Base Color'])
        profile=node('Bump',22,-276)
        profile.inputs['Distance'].default_value=.031
        profile.inputs['Strength'].default_value=.47
        if name=='Curtain':profile.invert=True
        link(trim.outputs['Fac'],profile.inputs['Height'])
        link(profile.outputs[0],p.inputs['Normal'])
        rough=node('MapRange',-342,70)
        rough.inputs['To Min'].default_value=.096
        rough.inputs['To Max'].default_value=.5 if name=='Curtain' else .78
        link(trim.outputs['Fac'],rough.inputs[0])
        link(rough.outputs[0],p.inputs['Roughness'])
        # A separate seeded pane field prevents the mortar from glowing.
        rooms=node('TexBrick',-974,-125)
        rooms.offset=0
        rooms.label='Occupied offices'
        for key in ('Scale','Brick Width','Row Height'):
            rooms.inputs[key].default_value=trim.inputs[key].default_value
        rooms.inputs['Mortar Size'].default_value=.241
        rooms.inputs['Color1'].default_value=(0,0,0,1)
        rooms.inputs['Color2'].default_value=(1,1,1,1)
        rooms.inputs['Mortar'].default_value=(0,0,0,1)
        link(coords.outputs['UV'],rooms.inputs['Vector'])
        ramp=node('ValToRGB',-640,-120)
        a,b=ramp.color_ramp.elements
        a.position=.721
        a.color=(0,0,0,1)
        b.position=.819
        b.color=(1,.611,.32,1)
        edge=ramp.color_ramp.elements.new(.925)
        edge.color=(.62,.8,.99,1)
        link(rooms.outputs[0],ramp.inputs['Fac'])
        link(ramp.outputs[0],p.inputs['Emission Color'])
        p.inputs['Emission Strength'].default_value=.035
