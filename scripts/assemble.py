"""Make a working Blender scene from generated modules and the packed exterior.
Run with -- layout.json After-Class.blend destination.blend from the site root.
No source imagery, measurements or campus geodata are required.
"""
from pathlib import Path
import sys, gzip, json, math, struct
import bpy
import numpy as np

source,library,out=map(Path,sys.argv[sys.argv.index('--')+1:])
homes=json.loads(source.read_text(encoding='utf8'))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.name='鹤鸣风光'
scene.unit_settings.system='METRIC'
with bpy.data.libraries.load(str(library.resolve()),link=False) as (available,used):
    used.meshes=list(available.meshes)
kit={m.name:m for m in used.meshes}
assert 'shelves' in kit and 'bunk' in kit
for m in kit.values():m.use_fake_user=True
def collection(name,parent=scene.collection):
    c=bpy.data.collections.new(name)
    parent.children.link(c)
    return c
colors={}
def tint(name,tone):
    if name not in colors:
        m=bpy.data.materials.new(name)
        m.diffuse_color=(*tone,1)
        m.roughness=.61
        colors[name]=m
    return colors[name]
def paint(hex):
    return tint(hex,[((v/255+.055)/1.055)**2.4 for v in bytes.fromhex(hex)])
def object(c,name,mesh,at=(0,0,0),angle=0):
    o=bpy.data.objects.new(name,mesh)
    o.location=at;o.rotation_euler[2]=angle;c.objects.link(o);return o
def surface(c,name,pos,faces,materials,indices):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(pos,[],faces)
    mesh.update()
    for m in materials:mesh.materials.append(m)
    mesh.polygons.foreach_set('material_index',np.asarray(indices,dtype=np.int32))
    mesh.validate(verbose=False)
    return object(c,name,mesh)
# Decode the render asset directly, without importing the closed source shells.
context=collection('00  |  Campus exterior')
blob=gzip.decompress(Path('public/university.bin').read_bytes())
cursor=4+struct.unpack_from('<I',blob)[0]
table,palette,plates,extra=json.loads(blob[4:cursor])
palette=list(palette)
palette[30]=[.115,.29,.47]
palette[31]=[.27,.52,.65]
exterior=[tint('Exterior %03d'%i,col) for i,col in enumerate(palette)]
for number,(category,n,m,ox,oy,oz,sx,sy,sz) in enumerate(table):
    p=np.frombuffer(blob,'<u2',n*3,cursor).reshape(3,n).T*[sx,sy,sz]+[ox,oy,oz]
    idx=np.frombuffer(blob,'u1',n,cursor+n*6)
    f=np.cumsum(np.frombuffer(blob,'<u2',m,cursor+7*n),dtype=np.int64).reshape(-1,3)%65536
    cursor+=n*7+m*2
    if category=='water':
        mats=[paint('54BED2')];indices=[0]*len(f)
    else:
        used,indices=np.unique(idx[f[:,0]],return_inverse=True)
        mats=[exterior[i] for i in used]
    surface(context,'%s %03d'%(category.capitalize(),number),np.column_stack([p[:,0],12.7-p[:,2],p[:,1]]).tolist(),f.tolist(),mats,indices)
assert cursor+720*1600==len(blob)
assert sum(row[2]//3 for row in table)==extra['triangles']
# The runtime's own vector-paved surface is packed for an offline viewport.
ground_path=source.with_name('Ground.png')
tex=bpy.data.images.load(str(ground_path.resolve()))
assert list(tex.size)==[2880,6400]
tex.pack()
bed=tint('Landscape | paved paths',(.45,.57,.31))
bed.use_nodes=True
image_node=bed.node_tree.nodes.new('ShaderNodeTexImage')
image_node.image=tex
bed.node_tree.nodes.active=image_node
bed.node_tree.links.new(image_node.outputs['Color'],bed.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
ground=surface(context,'Ground | vector paving',[(-360,-787.3,1),(360,-787.3,1),(360,812.7,1),(-360,812.7,1)],[(0,1,2,3)],[bed],[0])
uv=ground.data.uv_layers.new(name='Campus UV')
for k,coord in enumerate([(0,0),(1,0),(1,1),(0,1)]):uv.data[k].uv=coord
# Foliage is grouped by sector. Stems and clusters stay editable.
from collections import defaultdict
from mathutils import Vector
import bmesh
foliage=collection('04  |  Grounds')
colors_list=[paint(s) for s in ('547D2E','759829','34794C','98B438','CA8C2E','478338','A85430','694E35')]
bm=bmesh.new()
bmesh.ops.create_icosphere(bm,subdivisions=1,radius=1)
bm.verts.ensure_lookup_table()
bm.verts.index_update()
bud=np.array([tuple(v.co) for v in bm.verts])
tri=np.asarray([[v.index for v in f.verts] for f in bm.faces])
assert tri.shape==(20,3) and tri.min()==0 and tri.max()==len(bud)-1
bm.free()
trunk=np.array([[-.1,-.1,0],[.1,-.1,0],[.1,.1,0],[-.1,.1,0],[-.072,-.072,.535],[.072,-.072,.535],[.072,.072,.535],[-.072,.072,.535]])
sides=np.asarray([[i,(i+1)%4,4+(i+1)%4,i+4] for i in range(4)])
grove=defaultdict(list)
for t in extra['trees']:
    grove[math.floor(t[0]/158),math.floor(t[1]/158)].append(t)
for (i,j),tree_list in grove.items():
    vertices,faces,materials=[],[],[]
    for x,q,r,h,tone in tree_list:
        origin=[x,12.7-q,1]
        faces.extend((sides+len(vertices)).tolist())
        vertices.extend((trunk*[r,r,h]+origin).tolist())
        materials.extend([7]*len(sides))
        lift=.602 if h<3 else .664
        d=.392 if tone==2 else .337
        a=x*1.17+q
        ca,sa=math.cos(a),math.sin(a)
        for u,v,e,s,t in [(.03,.012,.42,.793,.767),(-.436,.21,-.029,.739,.712),(.371,.288,-.083,.693,.728),(.054,-.461,-.193,.77,.706)]:
            faces.extend((tri+len(vertices)).tolist())
            points=bud*[r*s,r*s*.98,h*d*t]+[r*u,-r*v*.98,(lift+e*d)*h]
            points[:,:2]=points[:,:2]@np.asarray([[ca,sa],[-sa,ca]])
            vertices.extend((points+origin).tolist())
            materials.extend([tone]*len(tri))
    surface(foliage,'Trees %d %d'%(i,j),vertices,faces,colors_list,materials)

# Match the web overview with five preframed orthographic cameras.
cameras=collection('05  |  Campus cameras')
for label,x,q,scale in [('South district',2,354,616),('North court',0,0,572),('All campus',0,-43,1600),('Library',23,-237,300),('South gate',33,490,281)]:
    cam=bpy.data.cameras.new(label)
    cam.type='ORTHO'
    cam.ortho_scale=scale
    cam.clip_start=.5
    cam.clip_end=4600
    yaw,pitch=math.radians(27.5),math.radians(31.5)
    direction=Vector((math.sin(yaw)*math.cos(pitch),-math.cos(yaw)*math.cos(pitch),math.sin(pitch)))
    obj=object(cameras,label,cam,Vector((x,12.7-q,1))+direction*1620)
    obj.rotation_euler=(-direction).to_track_quat('-Z','Y').to_euler()
    if label=='South district':scene.camera=obj
sun=bpy.data.lights.new('Afternoon','SUN')
sun.energy=2.54
obj=object(cameras,'Afternoon',sun,(125,-180,315))
obj.rotation_euler=Vector((-.6,.45,-1.)).to_track_quat('-Z','Y').to_euler()
scene.render.resolution_x=1760
scene.render.resolution_y=1040
scene.render.resolution_percentage=100

class Batch:
    def __init__(self):
        self.p=[];self.f=[];self.mat=[];self.which=[]
    def box(self,x,z,w,d,lo,hi,color):
        if color not in self.mat:self.mat.append(color)
        n=len(self.p)
        self.p.extend((x+a,-z+b,c) for c in (lo,hi) for b in (-d*.5,d*.5) for a in (-w*.5,w*.5))
        self.f.extend(tuple(x+n for x in f) for f in [(0,2,3,1),(4,5,7,6),(0,1,5,4),(1,3,7,5),(2,6,7,3),(0,4,6,2)])
        self.which.extend([self.mat.index(color)]*6)
groups={name:collection(tag) for name,tag in [('library','01  |  Library'),('school','02  |  Teaching'),('dorm','03  |  Residential')]}
palette={'slab':'E1CDA8','roof':'B7C4CC','well':'217C76','spine':'1E6A77','divider':'A6BEBA','rim':'E9DABE',
         'column':'974935','stair':'BDCAC8','glazing':'2D627F','portal':'164B60','cap':'E2D9B9','pier':'EFE3C2','fin':'EAEBE3','canopy':'E1DFD4','rail':'CCD5D9','coping':'E7EBE4'}
storeys=stairs=objects=0
for home in homes:
    group=collection('%02d  |  %s'%(home['id']+1,home['name']),groups[home['family']])
    base=object(group,home['name'],None,(home['x'],-home['z'],0),home['yaw'])
    base.empty_display_size=.4
    for floor in home['floors']:
        name=home['name']+(' | Roof' if floor['top'] else ' | L%d'%(floor['n']+1))
        branch=collection(name,group)
        batches={}
        storeys+=1
        for key,x,z,w,d,lo,hi,slope in floor['solids']:
            if key in kit:
                o=object(branch,name+' | '+key,kit[key],(x,-z,lo))
                o.parent=base
                dim=o.dimensions
                if key=='lowbed':
                    o.rotation_euler.z=math.pi*.5
                    w,d=d,w
                if key in ('index','console'):o.rotation_euler.z=math.pi
                o.scale=(w/max(.001,dim.x),d/max(.001,dim.y),(hi-lo)/max(.001,dim.z))
                objects+=1
                continue
            family='Plates' if key in ('roof','slab') else 'Stairs' if key=='stair' else 'Windows' if key=='glazing' else 'Walls'
            if family not in batches:batches[family]=Batch()
            b=batches[family]
            accent={0:'AD5539',1:'B85836',2:'873C2D',9:'A34331',15:'AB5134',30:'DEA472',31:'DEA472'}.get(home['id'],'D3D8D3')
            if key=='stair':
                stairs+=1
                for j in range(19):
                    u=x+(-1 if slope<0 else 1)*w*((j+.5)/19-.5)
                    high=floor['y']+abs(slope*w)*(j+1)/19
                    b.box(u,z,w/19,d,high-.312 if floor['n'] else floor['y'],high,'AEBEBF')
                    b.box(u,z,w/19,d,high-.038,high,'FFF0B9')
            elif key=='glazing':
                b.box(x,z,w,d,lo,lo+1.126,accent)
                b.box(x,z,w,d,lo+1.126,lo+2.836,palette[key])
                b.box(x,z,w,d,lo+2.836,hi,'E8DDBB')
            else:
                b.box(x,z,w,d,lo,hi,palette.get(key,accent))
        for category,b in batches.items():
            o=surface(branch,name+' | '+category,b.p,b.f,[paint(v) for v in b.mat],b.which)
            o.parent=base
scene.world=bpy.data.worlds.new('Sky')
scene.world.color=(.39,.62,.78)
scene['units']='One unit is one game metre. Interiors are original game geometry.'
scene['package']='The game kit includes the editable building shells, decks, stairs and linked furnishings. Web shaders, graphics and reverse-side trim are authored at runtime.'
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        s=area.spaces.active;s.overlay.show_overlays=False
        s.shading.type='SOLID';s.shading.color_type='TEXTURE';s.shading.show_cavity=True
        s.clip_end=5000;s.clip_start=.5;s.region_3d.view_distance=656;s.region_3d.view_location=(2,-341,2)
        s.region_3d.view_rotation=scene.camera.rotation_euler.to_quaternion()
        s.region_3d.view_perspective='CAMERA';s.region_3d.view_camera_zoom=5
bpy.context.view_layer.update()
for test in ['desk','study','bunk']:
    a=next(o for o in scene.objects if o.data==kit[test])
    print(test,tuple(a.dimensions))
    assert max(a.dimensions)<4 and min(a.dimensions)>.32
assert stairs==352 and storeys==208
print('Buildings',len(homes),'stories with roof',storeys,'flights',stairs,'placed fixtures',objects,flush=True)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out.resolve()),compress=True)
