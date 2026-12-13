"""Cycles microstructure for the editable kit. Export the clean glTF material
interfaces first. Real-time equivalents live in src/rendering/objects.js."""
import bpy

def surface_detail():
    finishes={
        # Anisotropic feature spacing in metres, normal depth, strength and dryness.
        'Bark':((12.,12.,1.91),.038,.73,.81),
        'Leaves':((20.,20.,10.),.004,.29,.48),
        'Paint':((78.,78.,83.),.00058,.14,.237),
        'AutoGlass':((33.,33.,4.7),.0004,.074,.084),
        'Metal':((23.,23.,32.),.0014,.28,.35),
        'Lens':((26.,13.,24.),.00066,.18,.161),
        'Rubber':((67.,67.,67.),.0013,.38,.73),
        'Enamel':((4.,4.,9.),.003,.327,.394)
    }
    for name,(scale,height,strength,rough) in finishes.items():
        mat=bpy.data.materials.get(name)
        if mat is None:continue
        nodes=mat.node_tree.nodes
        connect=mat.node_tree.links.new
        def make(kind,x,y,title):
            n=nodes.new('ShaderNode'+kind)
            n.location=x,y
            n.label=title
            return n
        uv=make('TexCoord',-1640,0,'Part coordinates')
        size=make('VectorMath',-1390,0,'Anisotropy')
        size.operation='MULTIPLY'
        size.inputs[1].default_value=scale
        texture=make('TexNoise',-1140,0,'Pores and grain')
        texture.inputs['Scale'].default_value=1.
        texture.inputs['Detail'].default_value=4.1
        texture.inputs['Roughness'].default_value=.662
        connect(uv.outputs['Object'],size.inputs[0])
        connect(size.outputs[0],texture.inputs['Vector'])
        p=nodes.get('Principled BSDF')
        p.location=(225,19)
        nodes.get('Material Output').location=(576,19)
        r=make('MapRange',-426,-89,'Micro roughness')
        r.inputs['To Min'].default_value=rough*.62
        r.inputs['To Max'].default_value=min(.985,rough*1.42)
        connect(texture.outputs[0],r.inputs[0])
        connect(r.outputs[0],p.inputs['Roughness'])
        bump=make('Bump',-418,-390,'Surface relief')
        bump.inputs['Strength'].default_value=strength
        bump.inputs['Distance'].default_value=height
        connect(texture.outputs[0],bump.inputs['Height'])
        connect(bump.outputs[0],p.inputs['Normal'])
        tint=next(n for n in nodes if n.type=='VERTEX_COLOR')
        tint.location=(-1162,333)
        ao=make('AmbientOcclusion',-898,388,'Joint / canopy shading')
        ao.inputs['Distance'].default_value=.153 if name!='Leaves' else .53
        ao.samples=3
        connect(tint.outputs[0],ao.inputs[0])
        cavity=make('MixRGB',-621,414,'Crevice tint')
        cavity.inputs[0].default_value=.43
        connect(tint.outputs[0],cavity.inputs[1])
        connect(ao.outputs[0],cavity.inputs[2])
        var=make('MixRGB',-267,321,'Weathering')
        var.blend_type='MULTIPLY'
        var.inputs[0].default_value=.56 if name in ('Bark','Rubber','Leaves') else .114
        connect(cavity.outputs[0],var.inputs[1])
        connect(texture.outputs[0],var.inputs[2])
        connect(var.outputs[0],p.inputs['Base Color'])
        if name=='Leaves':
            diffuse=make('BsdfTranslucent',559,-142,'Backlit lamina')
            blend=make('MixShader',797,65,'Transmitted sunlight')
            blend.inputs[0].default_value=.239
            connect(var.outputs[0],diffuse.inputs[0])
            connect(bump.outputs[0],diffuse.inputs['Normal'])
            connect(p.outputs[0],blend.inputs[1])
            connect(diffuse.outputs[0],blend.inputs[2])
            output=nodes.get('Material Output')
            output.location=(1037,0)
            connect(blend.outputs[0],output.inputs['Surface'])
        if name=='AutoGlass':
            p.inputs['Transmission Weight'].default_value=.44
            p.inputs['Metallic'].default_value=.115
