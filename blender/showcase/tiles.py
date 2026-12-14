"""Checkpoint a full-res frame as cropped render regions with denoising margins.
The caller must choose a fresh directory if any source asset has been edited.
"""
from cycles5 import frame,write_report
import json,time

def regions(scene,report,path,cols,rows,resume=False):
    r=scene.render
    w,h=r.resolution_x,r.resolution_y
    r.use_border=r.use_crop_to_border=r.use_persistent_data=True
    output=path.parent/(path.stem+'-regions')
    output.mkdir(parents=True,exist_ok=True)
    regions=[]
    for y in range(rows):
        for x in range(cols):
            x0,x1=x*w//cols,(x+1)*w//cols
            y0,y1=y*h//rows,(y+1)*h//rows
            # Denoise beyond the edge of the final crop to avoid boundary seams.
            left,right=max(0,x0-32),min(w,x1+32)
            bottom,top=max(0,y0-32),min(h,y1+32)
            file=output/f'{x}_{y}.png'
            regions.append(dict(file=file.name,x=x0,y=h-y1,left=x0-left,top=top-y1,
                width=x1-x0,height=y1-y0,bounds=[left,bottom,right,top]))
    regions.sort(key=lambda d: (d['x']+.5*w/cols-.5*w)**2+(d['y']+.5*h/rows-.5*h)**2)
    total=0
    for i,item in enumerate(regions):
        file=output/item['file']
        info=file.with_suffix('.json')
        left,bottom,right,top=item['bounds']
        # Blender truncates fractional border coordinates to integer pixels.
        r.border_min_x=(left+.01)/w;r.border_max_x=min(1,(right+.01)/w)
        r.border_min_y=(bottom+.01)/h;r.border_max_y=min(1,(top+.01)/h)
        if not (resume and file.is_file() and info.is_file() and json.loads(info.read_text()).get('region')==item):
            print('Computing region',i+1,len(regions),item,flush=True)
            frame(scene,dict(report,region=item),file)
        total+=json.loads(info.read_text())['seconds']
    combined=json.loads(info.read_text())
    combined.pop('region')
    combined.update(regions=regions,seconds=round(total,2),width=w,height=h)
    write_report(output/'layout.json',combined)
    print('Run node tools/assemble-regions.mjs',output,flush=True)
