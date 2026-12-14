"""Blender street assembly, collision proxies and measured vertex baking."""
from geometry import *
from compute import configure,execute,write_report
import json, time

def fixtures(t):
    # Instance the very same meshes as the browser, linking to one editable
    # library relative to the district master. Film exports localize the kit.
    library=SOURCE/'shared/city_kit.blend'
    if not library.exists():raise RuntimeError('Run the kit generator before the district')
    fleet=json.loads((ROOT/'src/traffic/fleet.json').read_text())
    with bpy.data.libraries.load(str(library),link=True) as (src,dest):
        dest.objects=[n for n in src.objects if n in ['Lamp','Palm','PalmB','RainTree','RainTreeB','Shrub','Grass','Vine','SignalPole','SignalHead','Wheel']+[m['name'] for m in fleet]]
    kit={obj.name:obj for obj in dest.objects if obj is not None}
    def instance(name,x,y,z=0,yaw=0,scale=1):
        obj=bpy.data.objects.new(name,kit[name].data)
        obj.location=(x,y,z)
        obj.rotation_euler.z=yaw
        obj.scale=(scale,)*3
        collection('Set dressing').objects.link(obj)
        return obj
    def light(where,watts,span,ext=False,color=(1,.76,.51)):
        l=bpy.data.lights.new('Street glow' if ext else 'Ceiling','AREA')
        l.energy=watts
        l.shape='DISK'
        l.size=span
        l.color=color
        l['exterior']=ext
        lamp=bpy.data.objects.new(l.name,l)
        lamp.location=where
        collection('Lighting').objects.link(lamp)
    seen=[0,0]
    for x,y,kind,sz in t.data['trees']:
        key=('RainTree' if kind else 'Palm')+('B' if seen[kind]%2 else '')
        instance(key,x,y,0,x*.48,sz)
        seen[kind]+=1
    for name,rows in t.data['planting'].items():
        for x,y,a,sz,z in rows:instance(name,x,y,z,a,sz)
    for x,y,a in t.data['poles']:
        instance('Lamp',x,y,0,a)
        if max(abs(x),abs(y))<52:light((x+1.98*cos(a),y+1.98*sin(a),6.72),235,1.78,True)
    for lobby in t.data.get('lobbies',[]):
        x,y=lobby['at']
        light((x,y,5.48),685,6.21,color=(.86,.92,1.))
    for shop in t.data['shops']:
        x,y=shop['at']
        light((x,y,3.95),390,5.35,color=(.88,.93,1.))
        light((*shop['entry'],2.82),137,2.48,True)
    # Preserve procedural concrete in the source master. The client instead
    # references the same shared texture triplet from surfaces.glb.
    for key in ('Stone',):
        mat=bpy.data.materials.get(key)
        if mat:surface_maps(mat,True)
    def car(x,y,a,index,floor=.018):
        spec=fleet[index]
        instance(spec['name'],x,y,floor,-a)
        dx,dy,r,dual=spec['axles']
        for i in (-1,1):
            for j in ((1,-1) if dual else (0,)):
                wheel=instance('Wheel',x+i*dy*sin(a)+j*dx*cos(a),y+i*dy*cos(a)-j*dx*sin(a),floor+r,-a,r)
                if not dual:wheel.scale.x*=.58
    for x,y,a,index in t.data['docks']: car(x,y,a,index,.186)
    onstreet=[(-4.8,18,pi,1),(4.8,26,0,2),(21,1.5,-pi/2,0),(-25,-1.5,pi/2,3),
              (33,4.76,-pi/2,4),(-1.8,-33,pi,6),(4.5,-28,0,7)]
    for args in onstreet:car(*args)
    # Gantries in the working scene mirror the animated signal controller.
    mesh=Mesh('Review time signals','Set dressing')
    for a in (0,pi/2,pi,pi*1.5):
        s,c=sin(a),cos(a)
        w,h=t.half if round(a/(pi/2))%2==0 else t.half[::-1]
        def point(q,r):return (q*c+r*s,-q*s+r*c)
        def box(x,y,z,width,depth,height,color,material='Metal'):
            mesh.box(*point(x,y),z,width,depth,height,color,material,rot=-a)
        px=w+.66;py=h+.72
        steel='414955'
        instance('SignalPole',*point(px,py),0,-a)
        instance('SignalHead',*point(1.56,py),0,-a)
        box((px+1.56)/2,py,5.44,px-1.18,.14,.13,steel)
        box(px-1.76,py,4.96,2.13,.082,.67,'0f614b')
        for j in range(3):
            z=5.56-j*.503
            on=j==(2 if a in (0,pi) else 0)
            tint=('fa381a','ffc23c','29ef60')[j] if on else '26313b'
            mesh.tube((*point(1.56,py-.224),z),(*point(1.56,py-.237),z),.184,tint,'Light' if on else 'Stone',16)
    mesh.produce()
    kit['Lamp'].library.filepath='//../shared/city_kit.blend'

def collision(t):
    """Human-auditable, unlit proxy in addition to the authoritative JSON."""
    m=Mesh('SOLID_'+t.city.upper(),'Collision')
    for x,y,w,d,b,top in t.data['walls']:
        m.box(x,y,(b+top)/2,w,d,top-b,'22ced2')
    for x,y,a,length,w,h in t.data['stairs']:
        center=(x+cos(a)*length/2,y+sin(a)*length/2)
        m.box(*center,h/2,hypot(length,h),w,.035,'ffa447',rot=a,roll=-atan2(h,length))
    for x,y,w,d,h in t.data['decks']:
        m.box(x,y,h-.029,w,d,.054,'a8ff56')
    proxy=m.produce()
    proxy.display_type='WIRE'
    proxy.hide_render=True
    proxy['units']='metres'
    export(SOURCE/t.city,'Collision','collision')
    proxy.hide_set(True)
    collection('Collision').hide_render=True

def bake_ao(t,quality=8):
    # Baking into a temporary per-corner attribute avoids a second set of
    # UV atlases on phones. Fold occlusion into the linear material tint.
    scene=bpy.context.scene
    report=configure(scene)
    scene.cycles.samples=quality
    scene.cycles.use_denoising=False
    scene.cycles.use_adaptive_sampling=False
    bpy.ops.object.select_all(action='DESELECT')
    meshes=[]
    for key in ('blocks','facade','plaza','shops','interiors','streets'):
        for obj in collection(key).objects:
            if obj.type!='MESH' or obj.modifiers:continue
            obj.select_set(True)
            target=obj.data.color_attributes.new('AO bake','FLOAT_COLOR','CORNER')
            obj.data.color_attributes.active_color=target
            meshes.append(obj)
    bpy.context.view_layer.objects.active=meshes[0]
    start=time.monotonic()
    report['bake_device']=execute(scene,lambda:bpy.ops.object.bake(type='AO',target='VERTEX_COLORS',use_clear=True),report)
    report['bake_seconds']=round(time.monotonic()-start,3)
    count=0
    values=[]
    for obj in meshes:
        attrs=obj.data.color_attributes
        tmp=attrs['AO bake'];out=attrs['Tint']
        ao=np.empty(len(tmp.data)*4,dtype=np.float32)
        rgb=np.empty(len(out.data)*4,dtype=np.float32)
        tmp.data.foreach_get('color',ao)
        out.data.foreach_get('color',rgb)
        baked=ao.reshape(-1,4)[:,0]
        if np.max(baked)>.01:
            values.append(float(np.mean(baked)))
            count+=len(baked)
            colors=rgb.reshape(-1,4)
            colors[:,:3]*=(.44+.56*np.sqrt(np.clip(baked,0,1)))[:,None]
            out.data.foreach_set('color',rgb)
        attrs.remove(tmp)
        attrs.active_color=attrs['Tint']
    if not count:raise RuntimeError('Cycles returned no usable occlusion')
    report.update(samples=quality,vertices=count,meshes=len(meshes),mean_ao=round(sum(values)/len(values),4))
    write_report(ROOT/'docs/assets'/(t.city+'-bake.json'),report)
    print('BRATATAT AO',report['bake_device'],count,report['mean_ao'],report['bake_seconds'],flush=True)
