import sys, math,json
from pathlib import Path
from xml.etree import ElementTree as et
from shapely.geometry import Polygon,LineString,Point,box

def read(f):
 x=et.parse(f).getroot()
 nodes={int(el.get('id')):(float(el.get('lon')),float(el.get('lat'))) for el in x.findall('node')}
 ways=[]
 for w in x.findall('way'):
  tags={el.get('k'):el.get('v') for el in w.findall('tag')}
  pts=[nodes[int(el.get('ref'))] for el in w.findall('nd') if int(el.get('ref')) in nodes]
  if len(pts)<2:continue
  ways.append((int(w.get('id')),tags,pts))
 return ways
def mapped(f,cx,cy):
 func=lambda pt:((pt[0]-cx)*111320*math.cos(cy*math.pi/180),(pt[1]-cy)*110900)
 for id,t,pts in read(f):
  p=list(map(func,pts))
  poly=Polygon(p).buffer(0) if p[0]==p[-1] and len(p)>3 else LineString(p)
  if poly.is_empty:continue
  yield id,t,poly

# Sizes and street widths are adapted for an arcade arena. Heights are in metres.
def number(text, default):
    try:
        return float(str(text).split(';')[0].split(' ')[0])
    except ValueError:
        return default

def convert(name, filename, lon, lat, off_x, off_z):
    lon += off_x / (111320 * math.cos(lat * math.pi / 180))
    lat += off_z / 110900
    scene = dict(center=[round(lon, 7),round(lat, 7)],scale=1.4,
                 source="© OpenStreetMap contributors, ODbL 1.0",
                 blocks=[],roads=[],parks=[],water=[])
    crop=box(-505,-505,505,505)
    def flatten(points):
        return [round(axis / scene['scale'], 1) for point in points for axis in point]
    unique={way[0]:way for file in filename.split(',') for way in mapped(file,lon,lat)}
    for uid,t,poly in unique.values():
        if not poly.intersects(crop) or 'indoor' in t or t.get('layer','0').startswith('-'):
            continue
        clipped=poly.intersection(crop)
        for p in getattr(clipped,'geoms',[clipped]):
            if p.geom_type=='Polygon':
                if p.area < 12:continue
                tol=.38 if p.distance(Point(0,0))<325 else 1.7
                points=flatten(list(p.simplify(tol).exterior.coords)[:-1])
                if name=='bucana' and uid==1265947484:
                    scene['bridge']=points
                elif t.get('building') and t.get('building') not in ('no','roof','construction','carport','shed'):
                    if t.get('location')=='underground' or number(t.get('min_height'),0)>4:continue
                    guess=1+(uid%4) if name=='davao' else (3+uid%10 if p.area>1800 else 2+uid%4)
                    if t.get('building') in ('house','residential','garage'):guess=1+uid%2
                    height=number(t.get('height'),number(t.get('building:levels'),guess)*3.25)
                    scene['blocks'].append([round(max(3,height)/scene['scale'],1),points])
                elif t.get('natural')=='water' or 'water' in t:
                    scene['water'].append(points)
                elif t.get('leisure') in ('park','garden','playground','pitch') or t.get('landuse') in ('grass','forest','recreation_ground') or t.get('natural') in ('wood','grassland'):
                    scene['parks'].append(points)
            elif p.geom_type=='LineString' and p.length>2:
                road=t.get('highway')
                if not road or road in ('steps','construction','proposed') or t.get('tunnel')=='yes':continue
                if t.get('level','0')!='0':continue
                trail=road in ('footway','path','cycleway','pedestrian')
                if trail and p.distance(Point(0,0))>360: continue
                width=2.2 if trail else max(number(t.get('lanes'),0)*3.2,4.3 if road=='service' else 7 if road in ('residential','unclassified') else 9.2)
                scene['roads'].append([round(width/scene['scale'],1),flatten(p.simplify(1.0).coords)])
    Path('maps/'+name+'.json').write_text(json.dumps(scene,separators=(',',':'),ensure_ascii=False)+'\n')
    print(name,scene['center'],len(scene['blocks']),'buildings',len(scene['roads']),'roads and paths')

if __name__=='__main__':
    convert('bgc',sys.argv[1],121.0508,14.55055,47,0)
    convert('davao',sys.argv[2],125.6095,7.0697,36,-41)


    convert('bucana',sys.argv[3],125.6071839,7.0473115,0,0)
