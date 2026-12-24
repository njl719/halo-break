"""Run in Blender 5.x with -- /path/to/sculta-rattle /output/dir.

Source meshes are parametric Sculta solids. Each model is an editable
Blender object with a local origin on its floor. Export the evaluated
Blender meshes, including chamfers, in a compact palette-indexed stream.
"""
import bpy
from mathutils import Euler, Vector
from pathlib import Path
from functools import lru_cache
from math import pi, cos, sin
import sys
import json
import gzip
import random
import subprocess

exe, root = map(Path, sys.argv[sys.argv.index('--')+1:])
root.mkdir(parents=True, exist_ok=True)
(root/'rattle').mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.name='After class | model library'
rng=random.Random(661)
paint={}
archive={}

def srgb(v):
    return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4

def material(hex):
    if hex not in paint:
        m=bpy.data.materials.new(hex)
        m.diffuse_color=tuple(srgb(v/255) for v in bytes.fromhex(hex))+(1,)
        m.roughness=.68
        paint[hex]=m
    return paint[hex]

@lru_cache(None)
def primitive(*args):
    data=subprocess.check_output([str(exe.resolve()),*map(str,args)]).decode('utf-8')
    (root/'rattle'/('%02d-%s.obj'%(primitive.cache_info().misses,args[0]))).write_text(data,encoding='utf8')
    pts,faces=[],[]
    for line in data.splitlines():
        w=line.split()
        if not w:continue
        if w[0]=='v':pts.append(Vector(map(float,w[1:4])))
        if w[0]=='f':faces.append([int(t.split('/')[0])-1 for t in w[1:]])
    assert pts and faces and min(min(f) for f in faces)==0
    return pts,faces

class Kit:
    def __init__(self,name,w,d,h):
        self.name=name
        self.span=(w,d,h)
        self.v,self.f,self.colors=[],[],[]
        self.mats=[]

    def part(self,tone,args,x=0,y=0,z=0,size=(1,1,1),rot=(0,0,0)):
        if tone not in self.mats:self.mats.append(tone)
        pts,faces=primitive(*args)
        rotate=Euler(rot).to_matrix()
        start=len(self.v)
        self.v.extend(tuple(rotate @ Vector((v[0]*size[0],v[1]*size[1],v[2]*size[2]))+Vector((x,y,z))) for v in pts)
        self.f.extend([i+start for i in f] for f in faces)
        self.colors.extend([self.mats.index(tone)]*len(faces))

    def box(self,tone,x,y,z,w,d,h,rot=(0,0,0)):
        self.part(tone,('box',1,1,1),x,y,z,(w,d,h),rot)

    def save(self,bevel=0):
        m=bpy.data.meshes.new(self.name)
        m.from_pydata(self.v,[],self.f)
        m.update()
        for c in self.mats:m.materials.append(material(c))
        for f,c in zip(m.polygons,self.colors):f.material_index=c
        obj=bpy.data.objects.new(self.name,m)
        scene.collection.objects.link(obj)
        obj.location=((len(archive)%4-1.5)*4.4,(len(archive)//4-1.3)*4.5,0)
        if bevel:
            mod=obj.modifiers.new('Edge breaks','BEVEL')
            mod.width=bevel;mod.segments=1;mod.limit_method='ANGLE'
            mod.use_clamp_overlap=True
        deps=bpy.context.evaluated_depsgraph_get()
        model=obj.evaluated_get(deps)
        mesh=model.to_mesh()
        mesh.calc_loop_triangles()
        # Duplicate palette seams, share vertices within each material.
        xs=[];ix=[];mapid={}
        for face in mesh.loop_triangles:
            mat=self.mats[face.material_index]
            for j in face.vertices:
                key=(j,mat)
                if key not in mapid:
                    mapid[key]=len(xs)//4
                    x,y,z=mesh.vertices[j].co
                    xs.extend([round(10000*x),round(10000*z),round(-10000*y),int(mat,16)])
                ix.append(mapid[key])
        archive[self.name]=[self.span,xs,ix]
        print(self.name,len(xs)//4,'vertices',len(ix)//3,'triangles')
        model.to_mesh_clear()

ink,slate,steel='24394A','3D5669','809CAF'
linen,white='E8DDC1','F9F6E6'
wood,oak,honey,bark='B67045','DB9D62','FFD193','754431'
red,navy,teal,sea,lime='DA5547','2F5776','187580','50C4B4','C3DE73'
brass='EDAE46'
books=[red,teal,navy,'B6D9CF','C3AF89',brass,'963D43','5B80A3','F09162']
half=pi*.5
k=Kit('shelves',.59,3.43,2.16)
k.box(bark,0,0,1.043,.41,3.31,2.086)
for y in [-1.687,0,1.687]:k.box(oak,0,y,1.06,.583,.052,2.12)
for i in range(6):
    z=.103+.399*i
    k.box(wood,0,0,z,.59,3.42,.057)
    if i==5:continue
    for side in [-1,1]:
        y=.065
        while y<1.48:
            width=rng.uniform(.089,.186)
            height=rng.uniform(.225,.35)
            k.box(rng.choice(books),0,side*(y+width*.5),z+.028+height*.5,.492,width-.009,height)
            if rng.random()<.35:k.box(linen,0,side*(y+width*.5),z+.109,.494,width-.016,.024)
            y+=width
k.box(honey,0,0,2.125,.59,3.43,.07)
k.save()

def desk(name,w,d,height,study=False):
    k=Kit(name,w,d,height)
    for s in [-1,1]:
        k.box(slate,s*(w/2-.12),.15,.38,.07,.39,.76)
        k.box(ink,s*(w/2-.12),.10,.047,.16,.59,.094)
        k.box(wood,s*w*.246,.09,.46,w*.485,.48,.54)
        k.box(oak,s*w*.246,-.158,.53,w*.469,.02,.061)
        k.box(slate,s*w*.242,-.36,.245,.058,.068,.49)
        k.box(slate,s*w*.242,-.36,.053,.37,.3,.07)
        k.box(teal,s*w*.242,-.355,.451,.42,.345,.081)
        k.box(navy,s*w*.242,-.495,.65,.35,.06,.41,(-.15,0,0))
        k.box(teal,s*w*.242,-.519,.77,.438,.07,.216,(-.15,0,0))
    k.box(bark,0,.15,.72,w-.025,.637,.048)
    k.box(oak,0,.15,.777,w,.664,.083)
    for j in range(2):
        k.box([teal,linen][j],-.53,.018,.84+j*.028,.3,.23,.026,(0,0,.14))
    k.box(white,.36,.186,.828,.41,.29,.015,(0,0,-.25))
    k.box(red,.43,.22,.842,.18,.017,.012,(0,0,.17))
    if study:
        k.box(brass,0,.28,.884,.034,.032,.166)
        k.box(teal,0,.24,.956,.51,.145,.078)
        k.box(white,0,.24,.924,.48,.14,.024)
    k.save(.011)
desk('desk',2.4,1.09,.92)
desk('study',2.22,1.14,.96,True)
k=Kit('console',2.09,.73,1.11)
k.box(slate,0,0,.5,1.91,.62,1)
k.box(wood,0,-.31,.55,1.85,.035,.8)
for s in [-1,1]:
    k.box(honey,.78*s,-.34,.55,.05,.046,.8)
k.box(red,0,-.349,.59,.4,.025,.4,(0,pi*.25,0))
k.box(oak,0,0,1.04,2.09,.73,.14)
k.save(.018)

k=Kit('index',.74,.7,1.3)
k.box(ink,0,0,.19,.63,.6,.38)
k.box(slate,0,.04,.69,.51,.4,.69)
k.box(white,0,-.046,1.064,.74,.542,.43,(-.23,0,0))
k.box(teal,0,-.325,1.102,.65,.024,.302,(-.23,0,0))
k.box(sea,0,-.362,1.002,.41,.027,.044,(-.23,0,0))
k.save(.018)
for n in [1,2]:
    k=Kit('lowbed' if n==1 else 'bunk',1.03,2.18,.78 if n==1 else 1.95)
    for x in [-.48,.48]:
        for y in [-1.046,1.046]:
            k.box(steel,x,y,.36 if n==1 else .963,.07,.067,.72 if n==1 else 1.926)
    for j in range(n):
        z=.37+j*1.075
        k.box(bark,0,0,z,1,2.17,.152)
        k.box(linen,0,0,z+.154,.964,2.119,.171)
        k.box(teal if not j else navy,0,-.273,z+.233,.981,1.61,.127)
        k.box(sea if not j else brass,0,-.463,z+.304,.985,.125,.026)
        k.box(white,0,.773,z+.29,.755,.409,.181)
        k.box(oak,0,1.04,z+.154,.965,.061,.453)
        k.box(oak,0,-1.04,z+.154,.965,.061,.322)
        if j:
            for side in [-1,1]:
                k.box(steel,side*.481,-.237,z+.461,.054,1.6,.072)
                k.box(steel,side*.481,.533,z+.243,.054,.061,.462)
            for i in range(4):
                k.box(steel,.48,.78,.28+.3*i,.062,.5,.053)
    k.box(oak,0,0,.194,.93,2.03,.26)
    k.save(.018)
k=Kit('locker',1.01,.65,2.01)
k.box(slate,0,0,1,1.01,.65,2)
for s in [-1,1]:
    k.box(teal if s<0 else navy,s*.25,-.327,1.017,.463,.063,1.924)
    k.box(linen,s*.25,-.364,1.74,.21,.02,.078)
    k.box(brass,s*.085,-.37,1.055,.037,.03,.172)
    for j in range(3):k.box(ink,s*.25,-.361,.24+.07*j,.277,.026,.032)
k.save(.009)
k=Kit('plant',2.34,1.08,1.13)
k.box(slate,0,0,.143,2.22,1.01,.286)
k.box(steel,0,0,.62,2.34,1.08,.913)
k.box(white,0,0,1.072,2.344,1.08,.065)
for side in [1,-1]:
    for j in range(7):k.box(ink,0,side*.539,.314+j*.095,1.945,.024,.052)
    x=side*.537
    k.part(ink,('cyl',.409,.036,16),x,0,1.108)
    k.part(slate,('pipe',.421,.372,.053,16),x,0,1.113)
    for i in range(6):
        k.box(steel,x,0,1.13,.753,.027,.022,(0,0,pi*i/6))
    k.part(white,('cyl',.096,.049,12),x,0,1.128)
k.save()
k=Kit('halo',2.72,2.72,.54)
for r,z in [(1.26,.29),(.92,.11)]:
    k.part(brass,('pipe',r,r-.114,.115,36),0,0,z)
    k.part('FFF8C6',('pipe',r-.013,r-.104,.048,36),0,0,z-.062)
    for i in range(3):
        a=i*2*pi/3
        k.part(ink,('cyl',.017,.5-z,6),(r-.046)*cos(a),(r-.046)*sin(a),(.5+z)/2)
k.save()
k=Kit('crest',2.14,.47,1.32)
for j in range(3):
    for s in [-1,1]:
        a=s*(.23+j*.198)
        k.box([brass,oak,linen][j],s*.433,0,.42+j*.118,1.014,.43,.124,(0,-a,0))
k.part(brass,('cyl',.105,.514,12),0,0,.358,rot=(half,0,0))
k.part(red,('pipe',.48,.388,.123,24),0,.056,.931,rot=(half,0,0))
k.save()
k=Kit('light',1.65,.42,.17)
k.box(slate,0,0,.112,1.646,.42,.098)
k.box('FFFFD5',0,0,.057,1.538,.342,.08)
for i in range(6):k.box(linen,-.628+.25*i,0,.045,.026,.358,.078)
k.save()
# A segmented curved terracotta screen built in Blender. The broad beam
# and fins use the same openings as the front row of reading galleries.
k=Kit('arc',3.15,1.12,.67)
for i in range(10):
    a=(i-4.5)*.0315
    x=10*sin(a);y=10*(1-cos(a))
    k.box('AB4633' if i%3 else 'AF493A',x,y,.313,.321,.535,.613,(0,0,a))
    k.box(linen,x,y,.658,.33,.576,.052,(0,0,a))
    k.box('7A3D34',x,y,.071,.328,.548,.119,(0,0,a))
k.save()
scene['method']='Sculta Rattle OBJ solids, Blender assembly, indexed game export'
scene['generator']='scripts/furnish.py'
scene.render.engine='BLENDER_EEVEE'
scene.world=bpy.data.worlds.new('Courtyard')
scene.world.color=(.43,.54,.67)
for obj in scene.objects:obj.select_set(False)
bpy.context.view_layer.objects.active=bpy.data.objects['study']
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str((root/'After-Class.blend').resolve()))
packed=gzip.compress(json.dumps(archive,separators=(',',':')).encode(),compresslevel=9,mtime=0)
Path('public/fixtures.bin').write_bytes(packed)
print('Sculta OBJ types:',primitive.cache_info().currsize,'Blender objects:',len(archive),'compressed:',len(packed))
