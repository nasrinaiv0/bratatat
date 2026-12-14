"""Inlay markings, repairs and drains in the same triangulation as the road."""
from math import cos,sin
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

class Carriageway:
    def __init__(self,mesh,half,colour,axis,span,cross):
        self.mesh=mesh
        self.points=[]
        self.faces=[]
        self.ink=[]
        # Only one carriageway owns the asphalt through a junction. Adjacent
        # roads meet at the same elevation, with neither gaps nor overlapping faces.
        limits=[(-103.5,103.5)]
        if axis:
            limits=[(-103.5,-span-3.75),(-span+3.75,-cross),
                    (cross,span-3.75),(span+3.75,103.5)]
        self.area=2*half*sum(b-a for a,b in limits)
        for a,b in limits:
            self.band(0,(a+b)/2,2*half,b-a,colour,priority=0)
        self.bases=len(limits)

    def polygon(self,points,colour,priority=4):
        i=len(self.points)
        self.points.extend(Vector(v) for v in points)
        self.faces.append(list(range(i,len(self.points))))
        self.ink.append((priority,colour))

    def band(self,x,y,w,h,colour,angle=0,priority=4):
        c,s=cos(angle),sin(angle)
        self.polygon([(x+a*w*c-b*h*s,y+a*w*s+b*h*c)
                      for a,b in ((-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5))],colour,priority)

    def arrow(self,x,y,side):
        # One unbroken silhouette. Stop line and stem follow the lane centre.
        pts=[(-.127,-1.63),(.127,-1.63),(.127,.28),(.53,.05),
             (0,1.53),(-.53,.05),(-.127,.28)]
        self.polygon([(x-side*u,y-side*v) for u,v in pts],'e2dfd3')

    def finish(self):
        vertices,_,faces,_,_,origins=delaunay_2d_cdt(self.points,[],self.faces,0,.000025,True)
        area=0.
        for face,sources in zip(faces,origins):
            if not any(i<self.bases for i in sources):continue
            a,b,c=(vertices[i] for i in face)
            area+=abs((b-a).cross(c-a))*.5
            ink=max(sources,key=lambda i:(self.ink[i][0],i))
            self.mesh.face([(v.x,v.y,0) for v in (a,b,c)],self.ink[ink][1],'Asphalt')
        if abs(area-self.area)>.015:
            raise ValueError(f'Road surface coverage differs by {area-self.area} square metres')
        self.mesh.produce()
