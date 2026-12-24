"""Pack the owner's glTF into render batches and a shared game-space collision field.
Run with Python 3 and numpy, scipy, numba, Pillow. The input is read-only.
"""
from pathlib import Path
from collections import defaultdict
import base64
import subprocess
import hashlib
import gzip
import json
import struct
import sys
import zlib
import numpy as np
from numba import njit
from scipy import ndimage as ndi

raw = Path(sys.argv[1]).read_bytes()
assert raw[:4] == b'glTF'
stop = 20 + struct.unpack_from('<I', raw, 12)[0]
doc = json.loads(raw[20:stop])
assert len(doc['meshes']) == 99
assert doc['meshes'][23]['name'] == 'South_North_Footbridge'
import math
from math import sin,cos,pi,radians
from PIL import Image, ImageDraw
grid_shape = (1600, 720)
floor = np.zeros(grid_shape, np.float32)
shelf = np.zeros_like(floor)
surface = np.zeros_like(floor)
structural = np.zeros_like(floor)
volumes = []
chunks = defaultdict(list)
animated = {3: 'swan0', 4: 'swan1', 5: 'swan2', 6: 'swan3', 25: 'tram'}
fixed_names = {1: 'water', 14: 'water'}
centers = {n['mesh']: np.array(n.get('translation',[0,0,0]), dtype=np.float32)
           for n in doc['nodes'] if 'mesh' in n}
assert len(centers) == len(doc['meshes'])


def accessor(i):
    a = doc['accessors'][i]
    b = doc['bufferViews'][a['bufferView']]
    assert not b.get('byteStride') and not a.get('sparse')
    cols = 3 if a['type'] == 'VEC3' else 1
    dtype = {5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]
    return np.frombuffer(raw, dtype, a['count']*cols, stop+8+b.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,3)


@njit
def raster(arr, verts, faces, constant, limit):
    # Sample surface heights on a one-unit grid, in local coordinates.
    rows, cols = arr.shape
    for t in faces:
        p, u, v = verts[t[0]], verts[t[1]], verts[t[2]]
        x, z = p[0]+359.5, p[2]+799.5
        a, b = u[0]-p[0], u[2]-p[2]
        c, d = v[0]-p[0], v[2]-p[2]
        det = a*d-b*c
        if abs(det)<1.e-7:
            continue
        if min(p[1],u[1],v[1])>limit:
            continue
        for r in range(max(0, int(np.ceil(z+min(0.,b,d)-1.e-5))), min(rows,int(z+max(0.,b,d)+1.00001))):
            for col in range(max(0,int(np.ceil(x+min(0.,a,c)-1.e-5))), min(cols,int(x+max(0.,a,c)+1.00001))):
                l = ((col-x)*d-(r-z)*c)/det
                m = (a*(r-z)-b*(col-x))/det
                if l>=-.00001 and m>=-.00001 and l+m<=1.00001:
                    h = constant if constant>0 else p[1]+l*(u[1]-p[1])+m*(v[1]-p[1])
                    if h<=limit and h>arr[r,col]:
                        arr[r,col] = h


parts = json.loads(Path('scripts/exterior-parts.json').read_text(encoding='utf-8'))
assert hashlib.sha256(raw).hexdigest() == parts['sha'], 'Re-index the source via exterior-parts.py'
homes=json.loads(subprocess.check_output(['node','--input-type=module','-e','import {storeys} from "./shared/houses.mjs";console.log(JSON.stringify(storeys))']))
fronts = json.loads(subprocess.check_output(['node','--input-type=module','-e','import {buildings} from "./shared/interiors.mjs";console.log(JSON.stringify(buildings.map(h=>h.front)))']))
replaced = {r[0] for r in homes}


def envelope(x, z, pad):
    result = np.zeros_like(x, dtype=bool)
    for i,(_,_,_,cx,cz,w,d,angle,_) in enumerate(homes):
        c,s = np.cos(np.radians(angle)),np.sin(np.radians(angle))
        u,v=(x-cx)*c-(z-cz)*s,(x-cx)*s+(z-cz)*c
        result |= ((np.abs(u) < .5*w+pad) & (np.abs(v) < .5*d+pad))
        for bay in fronts[i]:
            result |= ((np.abs(u-bay['x']) < .5*bay['w']+pad) & (v>.5*d-pad) & (v<.5*d+bay['reach']+pad))
    return result


def pack(part,kind):
    xyz = np.concatenate([v for v,m in part]).reshape(-1,3).astype(np.float32)
    if len(xyz)>62500:
        if len(part)>1:
            pack(part[:len(part)//2],kind)
            pack(part[len(part)//2:],kind)
        else:
            a,m = part[0]
            pack([(a[:len(a)//2],m)],kind)
            pack([(a[len(a)//2:],m)],kind)
        return
    paint = np.concatenate([np.full(len(v)*3,m,dtype=np.uint16) for v,m in part])
    lo = xyz.min(axis=0)
    stretch = (xyz.max(axis=0)-lo)/65535.
    pos = np.rint((xyz-lo)/np.maximum(stretch,1.e-10)).clip(0,65535).astype(np.uint16)
    unique, order, inv = np.unique(np.column_stack([paint,pos]).view('V8').ravel(),return_index=True,return_inverse=True)
    payload.append(pos[order].T.astype('<u2').tobytes())
    payload.append(paint[order].astype('u1').tobytes())
    # Delta-code the index stream for the outer gzip stage.
    ix = inv.ravel().astype(np.int32)
    payload.append(np.diff(ix,prepend=0).astype('<u2').tobytes())
    table.append([kind,len(order),len(ix),*lo.tolist(),*stretch.tolist()])


def encode(arr):
    flat=arr.ravel()
    starts=np.flatnonzero(np.r_[True,flat[1:]!=flat[:-1]])
    lengths=np.diff(np.r_[starts,len(flat)])
    pairs=bytearray()
    for i,n in zip(starts,lengths):
        v=int(flat[i])
        while n>0:
            size=min(n,65535)
            pairs.extend(struct.pack('<BH',v,size))
            n-=size
    return base64.b64encode(zlib.compress(bytes(pairs),9)).decode()



# The local scene is a stylisation. The public panorama guides the composition.
# There are no real room plans or live dependencies on external assets.
palette = [m['pbrMetallicRoughness']['baseColorFactor'][:3] for m in doc['materials']]
custom_colors = {}
def paint(hexcode):
    if isinstance(hexcode,int): return hexcode
    if hexcode not in custom_colors:
        rgb=np.array([int(hexcode[k:k+2],16) for k in (0,2,4)])/255
        # Merge visually identical tints into the same 8-bit material slot.
        for existing,slot in list(custom_colors.items()):
            if max(abs(a-b) for a,b in zip(bytes.fromhex(existing),bytes.fromhex(hexcode)))<=5:
                custom_colors[hexcode]=slot
                return slot
        custom_colors[hexcode] = len(palette)
        palette.append(np.where(rgb<.04045, rgb/12.92, ((rgb+.055)/1.055)**2.4).round(5).tolist())
    return custom_colors[hexcode]


plates,paths,canopy,footings = [],[],[],[]
triangles=defaultdict(list)
rng=np.random.default_rng(40824)
walk=Image.new('L',grid_shape[::-1])
garden=Image.new('L',grid_shape[::-1])
trails=ImageDraw.Draw(walk)
nursery=ImageDraw.Draw(garden)


def matrix(angle):
    t=radians(angle)
    return np.array([[cos(t),-sin(t)],[sin(t),cos(t)]])


def local(x,q,dx,dq,angle=0):
    c,s=cos(radians(angle)),sin(radians(angle))
    return x+dx*c+dq*s,q-dx*s+dq*c


def rect(x,q,w,d,a=0):
    return np.array([[-w,-d],[-w,d],[w,d],[w,-d]])*.5@matrix(a)+[x,q]


def arc(x,q,rx,rz=None,t1=0,t2=360,n=48,a=0):
    t=np.radians(np.linspace(t1,t2,n+1))
    return np.column_stack((rx*np.cos(t),(rz or rx)*np.sin(t)))@matrix(a)+[x,q]


def path(col,pts,width=0,land=0,grow=0):
    # Store vector commands. The client rasterizes them at device resolution.
    pts=np.array(pts)
    xy=list(map(tuple,np.rint(pts+[360,800]).astype(int)))
    if land is not None:
        if width:
            if width>=.5:
                trails.line(xy,land,max(1,round(width)))
                nursery.line(xy,grow,max(1,round(width)))
        else:
            trails.polygon(xy,land)
            nursery.polygon(xy,grow)
    if col:
        paths.append([col,width,*np.round(pts,2).ravel().tolist()])


def pad(col,x,q,w,d,a=0,land=0,grow=0):
    path(col,rect(x,q,w,d,a),land=land,grow=grow)


def dot(col,x,q,r,land=0,grow=0):
    path(col,arc(x,q,r,n=max(12,min(90,int(r*3)))),land=land,grow=grow)


def band(col,x,q,r1,r2,left=0,right=360,land=0,grow=0):
    count=max(6,int(abs(right-left)*.24))
    p=np.vstack((arc(x,q,r1,None,left,right,count),arc(x,q,r2,None,right,left,count)))
    path(col,p,land=land,grow=grow)


def stripe(col,points,width=.2):
    path(col,points,width,None)


def draw(mat,xyz,kind='site'):
    tri=np.asarray(xyz,dtype=np.float32).reshape(-1,3,3)
    triangles[kind,paint(mat)].append(tri)


def mass(v,f,limit=70,layer=floor):
    raster(layer,np.ascontiguousarray(v,dtype='f4'),np.ascontiguousarray(f,dtype=np.int32),0.,float(limit))


sq=np.array([[0,1,2],[0,2,3]])
cube=np.array([[0,1,2],[0,2,3],[4,6,5],[4,7,6]]+
              [[i,(i+4),(i+5 if i<3 else 4)] for i in range(4)]+
              [[i,(i+1)%4+4,(i+1)%4] for i in range(4)])[:,::-1]


def box(mat,x,q,w,d,b,h,a=0,solid=False,kind='site'):
    base=rect(x,q,w,d,a)
    verts=np.empty((8,3))
    verts[:4,0::2]=verts[4:,0::2]=base
    verts[:4,1]=b
    verts[4:,1]=b+h
    if solid:
        volumes.append([round(float(v),5) for v in (x,q,w,d,b,h,a)])
        if b<.36:
            mass(verts[4:],sq,layer=structural)
            path(None,base)
    draw(mat,verts[cube],kind)


def beam(mat,p1,p2,w,b,h,solid=False,kind='site'):
    x,q=p1
    X,Q=p2
    box(mat,(x+X)*.5,(q+Q)*.5,math.hypot(X-x,Q-q)+.02,w,b,h,
        -math.degrees(math.atan2(Q-q,X-x)),solid,kind)


def sheet(mat,pts,kind='site'):
    draw(mat,np.asarray(pts)[sq],kind)


def clip_outside(tris,x0,x1,q0,q1):
    # Polygon difference with the footprint of a playable insert.
    inner=np.asarray(tris)
    lo,hi=inner.min(axis=1),inner.max(axis=1)
    keep=(hi[:,0]<=x0)|(lo[:,0]>=x1)|(hi[:,2]<=q0)|(lo[:,2]>=q1)
    discard=(lo[:,0]>=x0)&(hi[:,0]<=x1)&(lo[:,2]>=q0)&(hi[:,2]<=q1)
    result=list(inner[keep])
    for poly in inner[~keep&~discard]:
        for axis,sign,pos in [(0,1,x0),(0,-1,x1),(2,1,q0),(2,-1,q1)]:
            if not len(poly):break
            inside,outside=[],[]
            for a,b in zip(poly,[*poly[1:],poly[0]]):
                u,v=sign*(a[axis]-pos),sign*(b[axis]-pos)
                (inside if u>=0 else outside).append(a)
                if (u>=0)!=(v>=0):
                    mid=a+(b-a)*u/(u-v)
                    inside.append(mid)
                    outside.append(mid)
            for j in range(1,len(outside)-1):
                result.append([outside[0],outside[j],outside[j+1]])
            poly=inside
    return np.asarray(result,dtype=np.float32).reshape(-1,3,3)


def source(idx,orig,target,yaw,stretch=(1,1,1),mask=None,skip=(),collide=True,palette_map=None):
    for p in doc['meshes'][idx]['primitives']:
        mat=p['material']
        if mat in skip: continue
        v=accessor(p['attributes']['POSITION']).astype(np.float64)+centers[idx]
        f=accessor(p['indices']).astype(np.int32)
        if mask:
            f=f[mask(v[f].mean(axis=1),mat)]
        if not len(f): continue
        v[:,::2]=(v[:,::2]-orig)@matrix(yaw)
        v*=stretch
        v[:,::2]+=target
        if idx==0:
            tri=clip_outside(v[f],43.2,77,-268.55,-234.45)
            tri=clip_outside(tri,16.23,45.44,-256,-216)
            v=tri.reshape(-1,3)
            f=np.arange(len(v),dtype=np.int32).reshape(-1,3)
        if not len(f): continue
        if idx==23:
            if mat==65: mass(v,f,6.43,shelf)
        elif idx in (20,21):
            if mat in (16,17,18,19,20,61):mass(v,f,4.7)
        elif collide and mat not in (27,35,36,55,66):
            mass(v,f,8 if idx in (8,12,13,37,38) else 68)
        draw((palette_map or {}).get(mat,mat),v[f],animated.get(idx,'site'))


def route(points,w=8,main=False):
    path('c6c4b7',points,w+2.8,2)
    path('eeebd8',points,w+.55,2)
    path('4c5251' if main else '6e7371',points,w,2)
    if main:
        stripe('e7c687',points,.4)
        for i in range(1,len(points)):
            a,b=map(np.array,points[i-1:i+1])
            delta=b-a
            length=np.linalg.norm(delta)
            e=delta/length
            side=np.array([-e[1],e[0]])
            for sign in [-1,1]:
                v=a+sign*side*(w/2-1.2)
                stripe('ecede1',[v,v+delta],.17)
                for j in range(1,round(w/7)):
                    v=a+sign*side*j*3.5
                    for k in range(2,int(length)-3,8):
                        stripe('deddd2',[v+k*e,v+(k+3.5)*e],.22)


def crossing(x,q,w,d,a=0):
    for offset in np.arange(-d/2,d/2,1.14):
        pad('eeebdb',*local(x,q,0,offset,a),w,.53,a,2)


def footpath(points,width=2.7):
    path('e4dec7',points,width,0)


def waterbody(p):
    path('a9b8a0',p,3)
    path('227281',p,0,1)


def oval_track(x,q,long,r,short,ang=0):
    t=np.vstack([arc(0,-long*.5,r,short,180,360,48),
                 arc(0,long*.5,r,short,0,180,48)])
    return np.vstack([t,t[0]])@matrix(ang)+[x,q]


# The central teaching precinct, athletic parks and riding grounds have
# distinct paving patterns that remain legible in the aerial view.
for center,size in [((0,0),(1800,2200))]:
    pad('dee5e7',*center,*size)
for i in [-1,1]:
    for z in range(-700,810,93):
        pad('edf0ed',i*492,z,355,84)
        pad('e5ebe8',i*387,z,123,62)
    for x in range(-246,270,84):
        pad('ebefed',x,i*761,74,298)
pad('91b367',0,-18,540,1160,grow=1)
pad('79a351',0,-8,509,1095,grow=1)
path('789d56',[(-284,-683),(-197,-698),(68,-731),(337,-717),(382,-664),(259,-443),(-256,-446)],grow=1)
path('779a53',[(-315,-660),(-159,-756),(294,-776),(523,-560),(371,-445),(-302,-454)],grow=1)
waterbody([(-950,-1080),(1000,-1080),(1000,-665),(375,-670),(277,-691),(158,-735),(42,-729),(-29,-744),(-104,-718),(-228,-725),(-299,-682),(-403,-693),(-486,-641),(-708,-702),(-950,-723)])
pad('84ad61',0,712,720,217,grow=1)
pad('91ba64',0,623,720,42,grow=1)
route([(-760,160),(602,160)],30,True)
route([(-750,-413),(640,-413)],23,True)
route([(-800,563),(720,563)],38,True)
route([(276,782),(276,-590),(319,-778)],27,True)
route([(-273,827),(-273,-526),(-232,-759)],28,True)
for x in [-272,276]:
    for z in [160,-413,563]:
        for side in [-1,1]:
            crossing(x+side*22,z,5.5,26)
            crossing(x,z+side*24,5.5,25,90)
            pad('d4d9d1',x+side*19,z,.64,27,land=2)
for q in [-403,145,177,543]:
    for x in [-207,-114,-66,39,135,210]:
        crossing(x,q,4.2,8)
for q in (157,163):
    pad('6b8f50',0,q,519,4,land=2)
    for side in [-1,1]:pad('dbdad5',0,q+side*.81,519,.16,land=2)
for p in [[(-254,130),(-254,-187),(-222,-226),(-203,-284),(-207,-348),(-160,-385),(229,-385),(253,-368),(253,120),(240,132),(-254,132)],
          [(-118,130),(-117,36),(-161,-139),(-212,-262),(-214,-361),(-199,-382)],
          [(-116,38),(-46,35),(-44,-59),(-52,-209),(-74,-260)],
          [(132,125),(132,-141),(100,-217),(87,-220),(87,-266),(100,-333),(94,-384)],
          [(96,-331),(249,-331)],[(119,-172),(249,-172)],[(129,-118),(249,-118)],[(133,-60),(251,-60)],
          [(144,-1),(254,-1)],[(129,47),(251,47)],[(127,86),(252,86)],
          [(-249,186),(248,186)]]:
    route(p,6.3)
for x,z in [(229,-225),(-142,419),(191,-346),(-162,-147),(-223,-335),(187,211)]:
    pad('b6b9aa',x,z,28,44)
    for offset in range(-18,19,3):stripe('f5f3e8',[(x-13,z+offset),(x-7,z+offset)])
# Water and promenades behind the library.
waterbody([(-83,-362),(-75,-371),(14,-372),(20,-355),(31,-346),(43,-362),(84,-366),(96,-349),(96,-310),(102,-279),(99,-267),(84,-251),(73,-222),(61,-216),(29,-221),(3,-222),(-7,-234),(-14,-246),(-49,-261),(-78,-268),(-84,-302)])
pad('c7c7b5',24,-259,93,49)
pad('d3cdbd',60,-231,30,28)
pad('c7c7b5',20,-226,64,15)
pad('bfc2b5',7,-227,22,18)
pad('c0c8bf',3,-251,48,42)
pad('cbcbbf',27,-268,73,68)
for i in [-1,1]:
    pad('c3c9be',31+i*51,-228,13,9)
    footpath([(33+i*27,-238),(33+i*53,-238),(33+i*62,-221),(34+i*63,-193)],5)
path('5a8c46',[(-52,-308),(-42,-318),(-32,-313),(-28,-303),(-34,-292),(-49,-286),(-60,-290),(-62,-299)],grow=1)
dot('9ab568',-47,-302,9,0,1)
footpath([(-50,-294),(-43,-303),(-45,-312),(-49,-316)],1.27)
for points,width in [([(-112,-258),(-68,-279),(-22,-259),(0,-257)],6.3),
                     ([(30,-285),(30,-354),(27,-386)],9),
                     ([(67,-251),(100,-257),(138,-255)],6),
                     ([(-56,-320),(-47,-315),(-31,-296)],2.3)]:
    path('d3cec0',points,width,4)
    for l,r in zip(points,points[1:]):
        beam('c6c2b3',l,r,width,.06,.18)
        a=np.asarray(r)-l
        n=np.array([a[1],-a[0]])/np.linalg.norm(a)
        for side in (-1,1):
            p=n*(width*.5-.18)*side
            beam('9c937d',l+p,r+p,.095,.92,.08)
            for t in np.linspace(.01,.99,max(3,int(np.linalg.norm(a)/3))):
                box('dddbce',*(l+t*a+p),.19,.19,.22,.78)
for (x,z),i in zip([(-68,-334),(-18,-340),(84,-321),(112,-291)],range(3,7)):
    source(i,centers[i][[0,2]],(x,z),0,(1.65,1.44,1.65),collide=False)
# Brick and limestone promenade linking the library to the teaching crescent.
pad('ede0c9',31,-122,32,214)
for xx in range(16,48,6):pad('a76555',xx,-122,.31,214)
for z in np.arange(-219,-23,9.6):
    pad('b3533a',31,z,33,.79)
    for x in [18,44]:
        pad('b6886a',x,z+4.7,.57,9.6)
        pad('afc47c',x,z+3.7,3.2,3.2)
        pad('82a74d',x,z+3.7,2.1,2.1)
        canopy.append((x,z+3.7,2.05,5.7,1))
for x in [-235,-93,-45,81,130,246]:
    footpath([(x,-95),(x,-36),(x+9,8),(x+7,62)],3.1)
for side in [-1,1]:
    for q in [-217,-193,-151,-119,-58,-38]:
        footpath([(32+side*14,q),(32+side*36,q+8),(32+side*61,q-10),(32+side*86,q-1)])
    for x,q in [(6,-175),(7,-77),(32,24),(137,37),(113,83),(177,95),(181,66)]:
        xx=32+side*(x+16)
        path('c99179',arc(xx,q,17,13,n=37),2.11)
        dot('aab26e',xx,q,3.6,0,1)
        path('c49277',[(xx,q+13),(xx+side*14,q+25),(xx-3*side,q+33)],2.2)
# Semi-circular fan, inlaid radial strips and the red sculpture court.
x,q=32,80
dot('84a459',x,q,74,0,1)
band('e3decd',x,q,0,73,180,360)
pad('e2decf',x,106,94,54)
for radius in [17,32.1,55,67]:
    count=3 if radius<40 else 7
    for i in range(count):
        a=180+i*180/count
        band('88ab49' if radius<65 else '679b43',x,q,radius-5.5,radius,a+2,a+180/count-2,grow=1 if radius>60 else 0)
        band('c0b693',x,q,radius,radius+.46,a+1,a+180/count-1)
for r in range(7,74,6):stripe('c0baa2',arc(x,q,r,None,180,360,96),.17)
for angle in range(180,361,10):
    u,v=cos(radians(angle)),sin(radians(angle))
    stripe('beb99d',[(x+u*4,q+v*4),(x+u*72,q+v*72)],.19)
for i in range(11):
    pad('b9ad98',x,q+5*i,94,.17)
for i in range(-9,10):
    pad('b9ad98',x+i*5,q+26,.17,51)
pad('ad7153',32,105,22,63)
pad('e2decb',32,105,19.1,64)
for r,c in [(20.5,'c59d85'),(19,'994431'),(18.4,'bf7b62'),(16,'893f35'),(15.5,'b76650'),(9,'e2d8bb'),(8,'749448')]:
    dot(c,x,100,r)
for i in range(0,360,30):
    t=radians(i)
    stripe('e1b9a0',[(x+9*cos(t),100+9*sin(t)),(x+19*cos(t),100+19*sin(t))],.35)
for side in [-1,1]:
    band('92aa5b',x,80,64,67,180 if side<0 else 328,212 if side<0 else 360)
    for t in np.arange(188 if side<0 else 316,230 if side<0 else 353,4):
        u,v=cos(radians(t)),sin(radians(t))
        canopy.append((x+70*u,q+70*v,1.95,4,3))
    for xx in [x+side*26,x+side*36]:
        pad('b8b399',xx,108,.4,44)
        for qq in [87,96,114,123]:
            pad('76a44b',xx,qq,3.7,3.7)
            canopy.append((xx,qq,1.75,4.55,1))
for q in [124,130,135]:pad('9a4335',32,q,34,.8)
# South-quarter rendering and collision use the same local primitives.
from types import SimpleNamespace
from southern import courts_and_avenue, landmarks, skyline
south=SimpleNamespace(path=path, pad=pad, dot=dot, arc=arc, stripe=stripe, box=box,
                     beam=beam, crossing=crossing, rect=rect, plates=plates, local=local,
                     canopy=canopy, oval_track=oval_track, route=route, footpath=footpath)
courts_and_avenue(south)


def athletics(x,q,south=False):
    length,rx,rz=90,48,36
    offset= -4 if south else 0
    path('d3d2bf',oval_track(x,q,length,rx+5,rz+5),land=2)
    path('b45742',oval_track(x,q,length,rx,rz),land=3)
    for i in range(9):
        stripe('e39f86',oval_track(x,q,length,rx-i*1.18,rz-i*1.18),.18)
    turf='3d8947' if not south else '5fa747'
    white='ede6c6'
    pad(turf,x,q,74,106,land=3)
    for i in range(-5,6):
        pad(('428f43' if i%2 else '398342') if not south else ('8eb944' if i%2 else '53a749'),
            x,q+9.36*i,71,9.43,land=3)
    for t in [-1,1]:
        path(turf,[(x-37,q+t*52),(x-14,q+t*66),(x+14,q+t*66),(x+37,q+t*52)],land=3)
        z=q+t*51.6
        for w,d in [(39,15.5),(19,5.4)]:
            stripe(white,[(x-w/2,z),(x-w/2,z-t*d),(x+w/2,z-t*d),(x+w/2,z)],.31)
        stripe(white,arc(x,z-t*10.4,8.1,8.1,35 if t<0 else 215,145 if t<0 else 325,32),.28)
        for side in [-1,1]:
            box('f7f4e8',x+3.62*side,z,.16,.17,.03,2.48)
            beam('e6e6df',(x+3.62*side,z),(x+3.62*side,z+1.7*t),.08,1.77,.11)
            box('e7e7df',x+3.62*side,z+1.7*t,.09,.12,.03,1.73)
        box('f7f4e8',x,z,7.36,.16,2.42,.14)
        box('e7e7df',x,z+1.7*t,7.29,.09,1.75,.095)
    stripe(white,[(x-33,q-51.6),(x+33,q-51.6),(x+33,q+51.6),(x-33,q+51.6),(x-33,q-51.6)],.31)
    stripe(white,[(x-33,q),(x+33,q)],.29)
    stripe(white,arc(x,q,9),.28)
    for sign in [-1,1]:
        for v in [-43,37]:
            stripe('e0c6a8',[(x+38.6*sign,q+v),(x+48*sign,q+v)],.25)
    bx=x-56
    for side in range(-2,3):
        paint_a=['f2963e','449dda','b7342a','68b5d5','e29c55'][side+2]
        for j in range(9):box(paint_a,bx+6.8-1.55*j,q+18*side,1.64,17.9,.0,.55+j*.54,solid=True)
        box('dbd9c8',bx-7.7,q+18*side,.83,18.1,0,5.6,solid=True)
    for s in (-1,1):
        for z in [-39,37]:
            dx=x+s*54
            box('a2a8a8',dx,q+z,.28,.28,0,20.6)
            box('62747b',dx,q+z,.65,4.5,20,2.2)
            for dz in range(-2,3):box('ecf1e1',dx-s*.36,q+z+dz,.18,.83,20.1,1.87)
    for i in [-1,0,1]:
        box('efe9da',bx-1,q+8*i,12,7.9,7.38,.25)
        for r in [-1,1]:box('d7dadb',bx-5,q+8*i+r*3,.2,.2,4.1,3.4)
    if not south:
        for i in range(-4,5):
            stripe('f1f0da',[(x-59+i*2,q-56),(x-59+i*2,q-46)],.19)


def courts(x,q,m,n,a=0):
    pad('a25744',x,q,m*18+2,n*31+2,a,3)
    for i in range(m):
        for j in range(n):
            xx,zz=local(x,q,(i-(m-1)*.5)*18,(j-(n-1)*.5)*31,a)
            def off(u,v):return local(xx,zz,u,v,a)
            pad('387957',xx,zz,15.2,28,a,3)
            stripe('eee4cc',np.vstack([rect(xx,zz,15.2,28,a),off(-7.6,-14)]),.17)
            stripe('ebe6cd',[off(-7.6,0),off(7.6,0)],.15)
            stripe('eee7c7',arc(xx,zz,2.4,n=22),.17)
            for side in [-1,1]:
                pad('bd624e',*off(0,side*11.1),4.8,5.4,a,3)
                stripe('e9dcc5',arc(*off(0,side*12.5),6.2,6.2,0 if side<0 else 180,180 if side<0 else 360,18,a),.2)
                box('ebefdf',*off(0,side*14),.14,.16,0,3.56,a)
                box('f6eedf',*off(0,side*13.3),1.75,.16,2.95,1.08,a)
                box('bd5e40',*off(0,side*12.84),.62,.68,2.98,.07,a)
    for s in [-1,1]:
        for t in range(m+1):
            box('d7d8c2',*local(x,q,(t-m*.5)*18,s*n*15.5,a),.13,.13,0,3.9,a)


athletics(-188,-21)
athletics(-182,270,True)
courts(-215,-144,4,2)
courts(170,-26,3,1,90)
courts(226,66,2,1)
courts(-221,465,3,2)
courts(120,208,2,1,90)
pad('bfbfad',-143,-317,114,89,14)
for side in [-1,1]:
    for n in range(8):
        pad('b29075',*local(-143,-317,0,(35+n*1.22)*side,14),111,.32,14)

# The silver exhibition roofs are custom surfaces, modelled as profiles.
# Take advantage of the author's lower envelope, and replace the generic cap.
def pool_hall():
    x,q,angle=-141,-317,14
    def pt(u,v,y):
        xx,z=local(x,q,u,v,angle)
        return [xx,y,z]
    def rect_curve(w,d,r,xx=0,zz=0):
        return np.vstack([arc(xx+sx*(w-r),zz+sz*(d-r),r,r,t,t+90,9) for sx,sz,t in
                          [(1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)]])
    def roof(u,v):
        return 17.7+1.9*np.cos(u*pi/71)-.0012*v*v+1.17*np.sin(v*pi/63)
    line=rect_curve(52,37,12.6)
    inset=rect_curve(13.1,25.1,5.3,31,-.9)
    for i,(a,b) in enumerate(zip(line,np.roll(line,-1,axis=0))):
        nxt=(i+1)%len(line)
        for ra,rb,ha,hb,mat in [(.96,1.006,0,12.56,'2d4b54'),(1.006,1.017,12.56,14.1,'b9c7c8'),
                                 (1.017,1,14.1,None,'eef2ef')]:
            def point(v,r,h):
                return pt(*v*r,h if h else roof(*v))
            sheet(mat,[point(a,ra,ha),point(b,ra,ha),point(b,rb,hb),point(a,rb,hb)])
        for j in range(4):
            # Wave-shaped porcelain fins wrap the lower glass wall.
            def edge(p,k):
                y=1.3+2.91*j+1.83*sin(5.65*(p[0]/52)+3.76*(p[1]/37)+.4*j)
                return pt(*p*(.985+.0038*y),y+k)
            sheet('d2dfdf',[edge(a,0),edge(b,0),edge(b,.57),edge(a,.57)])
        a2,b2=inset[i],inset[nxt]
        for j in range(6):
            p,r=a+(a2-a)*j/6,b+(b2-b)*j/6
            s,t=a+(a2-a)*(j+1)/6,b+(b2-b)*(j+1)/6
            surf=np.array([pt(*e,roof(*e)) for e in [p,r,t,s]])
            sheet('d5dcdf',surf)
            mass(surf,sq)
        sheet('99a3a6',[pt(*a2,roof(*a2)),pt(*b2,roof(*b2)),pt(*b2,14.5),pt(*a2,14.5)])
        sheet('bfcacb',[pt(31,-.9,14.5),pt(*b2,14.5),pt(*a2,14.5),pt(31,-.9,14.5)])
        shell=np.array([pt(0,0,14),pt(*a,14),pt(*b,14)])
        mass(shell,[[0,1,2]])
    for u in [-31,-23,-15,-7,1]:
        for v in [-17,-8,1,10,19]:
            box('96a4a7',*local(x,q,u,v,angle),2.47,2.47,roof(u,v)-.03,.34,angle)
            box('688797',*local(x,q,u,v,angle),1.77,1.77,roof(u,v)+.28,.09,angle)
    for v in np.arange(-21,24,3.1):
        box('919f9f',*local(x,q,31,v,angle),24,.19,14.48,.14,angle)
    for u in np.arange(21,43,2.5):
        box('96a7a7',*local(x,q,u,0,angle),.16,46.7,14.5,.14,angle)
    plates.append(['游泳馆','Entry',-131.23,10.32,-279.25,8.98,-2.24,1.6])


def wave_gym():
    # A ruled sinusoidal roof and high glass gallery.
    x,q,a=-191,103,1.9
    def height(u,v):
        return 16.7+4.54*math.cos((u+14)*math.pi/39)+.0072*v-1.73*(v/26)**2
    def pt(u,v,y):
        xx,z=local(x,q,u,v,a)
        return [xx,y,z]
    for sign in [-1,1]:
        box('cdc6ac',*local(x,q,sign*36.6,0,a),1.44,44,0,12.5,a)
        box('cfcec4',*local(x,q,0,21*sign,a),74.95,1.29,0,3.9,a)
        for i in range(-6,7):
            u=i*5.92
            box('e4e0d3',*local(x,q,u,sign*22,a),.39,.46,2.82,height(u,22)-2.7,a)
            if i%2:
                box('3f5e6e',*local(x,q,u,sign*21.73,a),3.1,.28,.22,2.65,a)
    for u in np.arange(-40,39.6,1.25):
        for j in range(8):
            v,w=-25+6.25*j,-25+6.25*(j+1)
            p=np.array([pt(i,z,height(i,z)) for i,z in [(u,v),(u+1.25,v),(u+1.25,w),(u,w)]])
            sheet('c9cece',p)
            if abs(u)<37 and abs(v)<25:mass(p,sq)
            if j in (0,7):
                front=v if j==0 else w
                sheet('eff0ea',[pt(i,front,height(i,front)+k) for i,k in [(u,-.69),(u+1.25,-.69),(u+1.25,.1),(u,.1)]])
            if u<-39 or u>38:
                end=-40 if u<0 else 40
                sheet('d9dcd7',[pt(end,z,height(end,z)+k) for z,k in [(v,-.69),(w,-.69),(w,.07),(v,.07)]])
        if abs(u)<37:
            for z in [-21.5,21.5]:
                sheet('4a6578',[pt(i,z,y) for i,y in [(u,3.74),(u+1.25,3.74),(u+1.25,height(u+1.25,z)),(u,height(u,z))]])
    for u in [-34,32]:
        for v in [-17.1,17.1]:
            box('e6e8e6',*local(x,q,u,v,a),.83,.91,0,height(u,v)+3.2,a)
    for s in [-1,1]:
        box('cab6a1',*local(x,q,0,s*23.4,a),74,5.2,3.96,.34,a)
        for z in [-12,-8,-4,0,4,8,12]:
            box('506c78',*local(x,q,s*37.44,z,a),.17,2.97,3.67,7.02,a)
    plates.append(['综合体育馆','Entry',-189.4,5.88,129.31,12.38,-.42,1.75])


pool_hall()
wave_gym()
pad('c7c9bb',-189,102,102,64)
source(19,(-236,-120),(-211,-198),-9,(1.1,1.04,1.03),collide=False)
courts(-211,-198,2,1)
# Equestrian park beyond the east-west avenue.
pad('819e51',-6,-540,477,213,grow=1)
route([(-251,-439),(-253,-550),(-220,-626),(-70,-649),(122,-648),(260,-610)],9)
route([(-130,-437),(-126,-601)],4.6)
pad('d4ccb5',-185,-476,102,74)
for x,q,w,d in [(-188,-554,98,79),(-93,-552,58,65)]:
    pad('f5e1b6',x,q,w,d,land=3)
    for side in [-1,1]:
        box('964638',x+side*w*.5,q,.5,d,0,.87)
        box('fff3d5',x,q+side*d*.5,w,.28,.08,.79)
    for a in np.arange(-w*.47,w*.48,8):
        for side in [-1,1]:box('fff6e1',x+a,q+side*d*.5,.28,.28,0,1.54)
    for i in range(14):
        u,v=[x,q]+rng.uniform(-.42,.42,2)*[w,d]
        for dx in [-1,1]:box('f8f0df',u+dx*2.25,v,.12,.14,0,1.47)
        box('a4472a' if i%2 else '3c70a2',u,v,4.58,.16,.82,.21)
source(11,(-225.1,-585.8),(-185,-477),-9,(.99,.94,.95),
       palette_map={23:'315cbc',56:'2653a6',18:'4975cf',19:'3758ba',20:'d99c5c'})
for w,col in [(85,'d7c395'),(83,'ecdcb7'),(64,'668640'),(62,'698f3d')]:
    path(col,oval_track(74,-539,102,w,w*.99,90),land=3)
stripe('e6e2c6',oval_track(74,-539,102,64,64,90),.69)
source(13,(33.7,-658),(75,-536),-9,(1.23,.83,1.34),
       mask=lambda c,m: c[:,1]>1.05,skip=(3,4,12,14))
for side in [-1,1]:
    for i in range(-5,6):
        xx=75+i*21
        box('c7cdd1',xx,-539+side*87,.36,.36,0,16)
        box('eeecd5',xx,-539+side*87,3.6,.6,15.3,1.5)


# Landmarks. Preserve the open horseshoe of the owner's library.
source(0,(0,0),(-18.3,78),-8.5,(1,.787,1),skip=(6,7,27,36),
       palette_map={19:'ced3d1',16:'b0593e',17:'e8e6dc',47:'4d5e65',32:'5a7b8b',26:'6290a2',35:'d2d7c9'})
plates.append(['图书馆','Library',57.8,11.46,-222,2.24,0,7.46])
source(8,(58,-12),(32,100),-9,(1.17,.97,1.17),lambda p,m:(p[:,2]>-23)&(p[:,1]>.3),skip=(6,7,3,17,20,36,43),palette_map={23:'916343',16:'955235',18:'c2ab82'})

# Distinctive frontages visible from the court. The brick returns, shading
# fins and the roof signs are shallow details beyond the walking surface.
for i in range(5):
    y=i*3.57
    box('4e687c',63.64,-222.61,5.52,.26,y+.73,2.43)
    box('cb6747',63.64,-222.19,5.93,.67,y+.14,.59)
    for x in [61.54,63.46,65.41]:
        box('c2c9c0',x,-222.38,.069,.14,y+.64,2.26)
    for x in [49.42,52.1,54.78]:
        box('507182',x,-222.46,1.27,.16,y+.88,1.98)
        box('dadcd6',x,-222.29,1.61,.51,y+.75,.13)
for xx in [47.17,60.62,66.65]:
    box('bc5639',xx,-222.41,.59,.74,.05,18.87)
for j in range(12):
    x=1+j*1.09
    z=-233+.663*x-.017*x*x
    angle=-math.degrees(math.atan(.664-.034*x))
    box('e2dccb',x,z,1.5,1.22,.3,14.09,angle)
    for n in range(11):
        box('b9af96',x,z+.65,.7,.19,.71+n*1.21,.72,angle)
        box('eee7d3',x-.12,z+.78,.49,.16,.87+n*1.21,.41,angle)
# A low glazed walkway around the north end of the atrium.
for y in [4.2,8.55,12.9]:
    box('dce3df',31.3,-267.1,28.1,1.88,y,.27)
    box('6c95a4',31.3,-266.12,28.1,.15,y+.28,1.38)
    box('c5cebe',31.3,-266.1,28.1,.25,y+1.56,.18)
    for xx in np.arange(17.5,45,.93):box('b9c7c9',xx,-265.92,.068,.12,y+.28,1.44)
for x in [19.4,26.7,34.73,42.05]:
    box('bfc4b8',x,-267.9,.58,.67,0,13)
for v in [-268,-263,-258,-253,-248,-243,-238,-233,-228,-223]:
    pad('bdc9ae',28,v,3.44,3.76)
    pad('e8eadf',28,v,3.56,3.55)
for x in [23,37]:
    for q in [-242,-234,-226]:
        pad('b0b8a1',x,q,3.5,5.9)
        pad('82a353',x,q,3.14,5.4)
        canopy.append((x,q,1.6,3.74,1))
for x in [46,53]:
    box('dcded8',x,-224.27,.27,.21,0,18.01)
# North-court rills and a light stone inlay.
for right,left in [(217,179),(360,325)]:
    band('b9bcb5',32,80,73.3,77.4,left,right)
    band('2990ad',32,80,74.3,76.6,left,right)
    for t in np.linspace(left,right,12):
        x,q=32+75.48*cos(radians(t)),80+75.48*sin(radians(t))
        box('c0d1d1',x,q,.25,2.74,.02,.14,90-t)
pad('c3b5a5',32,86,26,6)
pad('e9e7dd',32,86,24,5.7)
for u in np.arange(-12,12,1.32):
    for v in [-1,1]:
        pad('8a8b83' if round(u*5.25)%2 else 'b2b3a0',32+u,86+1.2*v,1.17,1.15)
for side in [-1,1]:
    for i in range(6):
        offset=5.2+11.8*i
        xx=32+side*offset
        z=3.16+31.8*(offset/84.5)**2+1
        box('91452e',xx,z,.54,.51,.03,4.67)
        box('e4dfcd',xx,z,.72,.69,.02,.43)
        box('d5d8c9',xx,z,.66,.66,4.67,.29)
    for i in range(9):
        x=32+side*(18+i*3.38)
        q=3.18+31.8*((x-32)/84.5)**2+.32
        box('e6e7e1',x,q,.136,.38,5.1,15.46)
plates.append(['鹤鸣风光','Board',32,12.98,4.92,19.52,0,8.72])
# The riding hall has two pitched ridges and an orange entrance porch.
for y,z,r in [(12.2,-450,4.74),(16.4,-476,3.95)]:
    for side in [-1,1]:
        mid=z+side*12
        for i in range(24):
            x=-231+i*3.92
            sheet('385fba' if i%2 else '335cb1',[[x,y+r,z],[x+3.94,y+r,z],[x+3.94,y,mid],[x,y,mid]])
box('b18c58',-185,-449.7,33,4.3,0,11.96,solid=True)
for x in np.arange(-199,-170,3.2):
    box('55717b',x,-447.45,2.5,.31,.01,10.86)
    box('e9c08a',x-1.41,-447.14,.55,.54,.01,11.43)
for y in [3.42,6.96,10.67]:
    box('e1a361',-185,-447.09,32.65,.45,y,.32)
plates.append(['马术馆','Entry',-185,12.41,-446.8,10.2,0,1.55])
# A framed, curved southern entrance. Its horizontal lintel follows the
# axis of the tree-lined boulevard rather than forming five identical arches.
for i in range(18):
    u,v=-32+i*64/18,-32+(i+1)*64/18
    a,b=[33+u,516+.005*u*u],[33+v,516+.005*v*v]
    beam('7f3934',a,b,4.41,8.19,3.24,True)
    beam('ebebdf',(a[0],a[1]+2.24),(b[0],b[1]+2.24),.31,7.84,2.86)
    beam('e9e7db',a,b,4.66,11.38,.46,True)
    beam('f1ede3',a,b,4.72,7.51,1.01,True)
    beam('d8d9d1',a,b,4.85,7.43,.21)
for v in [-31,-27,-20,-12,-6,6,12,20,27,31]:
    end=abs(v)>26
    x,q=33+v,516+.005*v*v
    box('80352e' if end else 'eee9e0',x,q,3.8 if end else 1.69,4.14,0,11.4 if end else 7.68,-v*.52,solid=True)
    box('b9b7b1',x,q,4.08 if end else 1.97,4.42,0,.54,-v*.52,solid=True)
box('f1ebdf',33,518.78,29.43,.42,7.49,2.49)
box('a59681',51.6,528.62,8.7,2.14,0,2.84,solid=True)
box('c3b8a1',51.6,528.62,9.74,2.57,.04,.31,solid=True)
plates.extend([['鹤鸣风光','Frieze',33,10.03,519.46,20.6,0,2.01],
               ['鹤鸣风光','Stone',51.6,2.63,529.76,7.41,0,1.57]])
source(21,(50,82),(32,137),-9,(1,.91,.85),skip=(6,36))
source(23,(30.8,103.7),(-27,154),-9,(1.22,1,1.15),skip=(6,7))
pad('bdbfb0',-25,101,19,37)
pad('c8cbbf',-25,209,17,34)
source(25,(-259.3,151.2),(-115,157),90,(1,.88,1))
for x in np.arange(-229,267,30):
    box('676d6d',x,160,.18,.18,0,6.35)
    box('8e948d',x,160,.21,8.1,6.17,.11)
for q in [157,163]:box('6f706e',0,q,514,.06,5.72,.058)
source(37,(164,390),(92,447),9,(.78,.6,.95))
source(38,(206,-362),(156,-222),9,(1,.87,1))


def floor_bay(x,z,w,d,a,floors,panel,trim,style='normal',both=True,depth=3.57):
    # Solid wing extensions. Each ribbon is geometric, with an independent
    # sill, recess, canopy, and vertical concrete fins.
    def put(mat,u,v,W,D,b,H,solid=False):
        box(mat,*local(x,z,u,v,a),W,D,b,H,a,solid)
    cap=floors*depth
    glass='517184' if style!='tower' else '36586c'
    put(panel,0,0,w,d,0,cap,True)
    put('d1d4ce',0,0,w+.34,d+.38,cap-.05,.25,True)
    put('bdc6c6',0,0,w-.43,d-.37,cap+.19,.092)
    for sign in [-1,1]:
        put(trim,0,sign*(d/2+.08),w+.21,.33,cap,.77,True)
        put(trim,sign*(w/2-.06),0,.28,d,.22+cap,.49,True)
    if w>13.8:
        put('dbe0d8',w*.19,-d*.195,5.1,3.6,cap+.2,1.64,True)
        put('a1a6a6',w*.19,-d*.195,5.3,3.85,cap+1.79,.18)
        for k in [-1,0,1]:
            put('79888c',-w*.22+k*1.55,-d*.154,1.1,1.5,cap+.19,.77,True)
    if style=='tower':
        put('437090',0,0,w-.98,d-1.77,cap+.29,.13)
        for u in range(-int(w/2)+3,int(w/2)-1,3):
            put('a0bac0',u,0,.13,d-1.73,cap+.414,.08)
        put('dab877',-w*.16,-d*.12,w*.32,d*.43,cap+.39,2.27,True)
        put('868887',-w*.16,-d*.12,w*.35,d*.45,cap+2.55,.21)
    for sign in ([-1,1] if both else [1]):
        end=d/2*sign
        n=max(2,round(w/(3.5 if style!='tower' else 3.24)))
        spacing=w/n
        for j in range(floors):
            b=depth*j
            reach=1.16 if style=='tower' else .38
            put(glass,0,end+sign*.04,w-.47,.21,b+.86,2.11)
            put('9eafb0',0,end+sign*.142,w-.44,.071,b+2.47,.092)
            put(trim,0,end+sign*.09,w+.08,reach,b+3.21,.24)
            put(trim,0,end+sign*.144,w-.31,.28,b+.83,.092)
            if style in ('tower','dorm'):
                put('4f6671',0,end+sign*.24,w-.55,.23,b+.83,.28)
                put('f6e3bb' if style=='tower' else 'eef1ea',0,end+sign*.296,w-.44,.25,b+1.05,.095)
        for i in range(n+1):
            u=spacing*i-w/2
            put(trim if style!='brick' else panel,u,end+sign*.1,.30 if style!='brick' else .63,.54,.0,cap+.37,True)
            if i<n:
                put('b2bcb9',u+spacing*.49,end+sign*.128,.112,.158,.6,cap-.64)
            if style in ('tower','dorm') and i%3==0:
                put('eebc82' if style=='tower' else 'bec7c3',u,end+sign*.357,.78,.88,0,cap+.45,True)
        if style=='tower':
            for shift in [-.37,.38]:
                put('c58456',w*shift,end+sign*.121,.49,.66,.01,cap)
    if style=='tower':
        for s in [-1,1]:
            for t in [-1,1]:
                put('bc8054',s*w*.5,t*d*.22,.49,d*.21,.41,cap)
                put('5d7279',s*(w*.5+.263),t*d*.17,.14,d*.125,.95,cap-1)
            for j in range(floors):
                put('e0b189',s*(w*.5+.286),0,.22,d*.57,j*depth+2.78,.86)


def crescent():
    # Continue the playable centre on the same curve, exposing the fan court.
    for sign in [-1,1]:
        samples=np.linspace(21.9,84.5,20)
        def edge(dx,depth):
            f=(dx/84.5)**2
            return np.array([32+sign*(dx+max(0,dx-21.9)*.009*depth),
                             3.18+31.8*f-depth])
        for i,(u,v) in enumerate(zip(samples,samples[1:])):
            p,r=edge(u,0),edge(v,0)
            a,b=edge(u,17.4),edge(v,17.4)
            foot=np.array([p,r,b,a])
            top=21.42
            plane=np.column_stack([foot[:,0],[top]*4,foot[:,1]])
            draw('d9deda',plane[sq])
            mass(plane,sq)
            path(None,foot)
            for h in [0,1]:
                l,m=(p,r) if not h else (a,b)
                for n in range(6):
                    y=n*3.57
                    beam('a7573b' if not h else 'c0b196',l,m,.4,y,1.07)
                    beam('567689' if i%3 else '587381',l,m,.23,y+1.05,2.04)
                    beam('c5d0cf',l,m,.32,y+2.49,.095)
                    beam('e4e6df',l,m,.57,y+3,.59)
                beam('e4e7df',l,m,.62,top,.76)
                for pt,size in [(l,.34),((l+m)*.5,.125)]:
                    box('e5e6dc',*pt,size,size+.22,0,top+.41)
                if i%3==0:box('f7f9ed',*l,.56,.73,.39,top+.43)
            if i==len(samples)-2:
                beam('e1e5df',r,b,.59,0,top+.8)
                for j in [.24,.38,.68,.81]:
                    beam('618190',r+(b-r)*j,r+(b-r)*(j+.044),.7,.99,top-2.06)
            beam('cfd2ca',p,a,.13,top,.16)
            if i%6==3:
                mid=((p+r)*.5+a+b)/3
                box('eff1ed',*mid,4,3.16,top+.05,1.44)
                box('bfc6c3',*mid,4.3,3.41,top+1.46,.12)
        beam('d3dbd4',edge(21.9,0),edge(21.9,17.4),.34,0,22.14)
    # An inset LED board and glazed lintel give the facade its dark centre.
    for i in range(-3,4):
        u=i*(43.8/13)
        z=3.19+1.854*(u/21.9)**2
        a=-math.degrees(math.atan(3.708*u/21.9**2))
        for level in [1,2,3,4,5]:
            box('28535e',32+u,z+.21,3.42,.33,3.57*level+.017,3.54,a)
            for b in [-1.58,0,1.58]:
                box('7d9290',32+u+b,z+.37,.096,.26,3.57*level,3.56,a)
            box('aabcb6',32+u,z+.39,3.49,.18,3.57*level+.25,.15,a)
    box('bcc6bc',32,4.41,20.9,.64,6.84,9.85)
    box('252d32',32,4.79,20.05,.16,7.21,9.1)
    box('973e32',32,4.86,21.35,.4,5.94,.88)
    plates.append(['鹤鸣风光','Gate',32,7.38,5.14,12.66,0,.71])


crescent()


# Attach occupied wings along their closed ends. All open doors and the
# jumpable sill side keep free ground and a corridor of daylight.
lengths={2:79,4:58,5:64,6:76,8:55,14:72,15:81,16:89,
         17:52,18:55,19:63,20:62,24:60,25:64,26:54,27:51,28:64,29:58,30:49,31:47}
for i,(_,__,family,x,z,w,d,a,n) in enumerate(homes):
    width=lengths.get(i,w)
    base=rect(x,z,width+5,d+9,a)
    path('c7c9bb',base)
    footings.append([x,z,width,d,a,n*3.57])
    if i in lengths:
        span=(width-w)*.5
        style='dorm' if family=='dorm' else 'brick' if i in [2,15,16] else 'normal'
        panel= 'd9a772' if i in [30,31] else '873f32' if i==2 else 'd8dcd6' if family=='dorm' or i in [4,5,6,8,14] else 'ab5a43'
        trim='deddd8' if i!=15 else 'c57a5e'
        for sign in [-1,1]:
            m,k=local(x,z,sign*(w+span)*.5,-3.87 if i==2 else 0,a)
            floor_bay(m,k,span,d,a,n,panel,trim,style)
            for j in [-1,1]:
                box(trim,*local(m,k,sign*span/2,j*(d/2-.72),a),.54,1.4,0,n*3.57+.61,a)
            if family=='dorm':
                box('ae6751',*local(m,k,sign*(span*.5+.06),0,a),.36,d*.53,0,n*3.57,a)
                for side in [-1,1]:
                    box('74919a',*local(m,k,sign*(span*.5+.27),d*side*.17,a),.15,1.54,.66,n*3.57-.65,a)
# Courtyards and short cross-wings.
for i,sign,offset,w,d,n,color in [
        (2,-1,-14,13,16,5,'995340'),(2,1,-14,14,16,5,'995340'),
        (16,-1,-19,10,27,5,'b2624b'),(16,1,-19,10,27,5,'c16d53'),
        (16,0,-39,89,13,5,'b9664c'),(15,-1,-13,10,14,4,'a3543c'),
        (19,-1,-11,11,13,6,'dadbd8'),(20,1,-12,9,14,6,'dadbd8'),
        (17,1,-13,10,15,6,'dddcd7'),(18,-1,10,10,13,6,'dad8d1'),
        (6,-1,-13,11,18,4,'d8d5c9'),(6,1,-10,12,11,4,'d7d8d0'),
        (26,1,-10,9,13,6,'dbd9ce'),(27,-1,-10,9,13,6,'dfdfd6')]:
    x,z,a=homes[i][3],homes[i][4],homes[i][7]
    u=sign*(lengths[i]-w)/2
    xx,q=local(x,z,u,offset,a)
    floor_bay(xx,q,w,d,a,n,color,'e9e8de')
    if i==16:
        box('c78064',xx,q,w-.08,d-.65,n*3.57+.51,.11,a)
for i in range(15):
    x,q=local(-85,-99,-33+i*4.7,-11.4,15)
    box('edeee3',x,q,.32,7.7,18.02,.34,15)
for x,q,w,d,n,a,clr in [(-58,13,21,12,3,15,'d4d5ce'),
                         (-217,394,16,49,5,0,'d7c5ac'),
                         (159,19,49,15,5,0,'ebe9de'),(196,-95,18,18,3,0,'bfc7ce'),
                         (193,-66,52,16,4,0,'cecec6'),(184,-360,41,16,5,0,'cecec6'),
                         (225,-365,33,15,4,0,'d7dacd'),
                         (230,221,14,16,5,0,'cfdbde')]:
    floor_bay(x,q,w,d,a,n,clr,'ecede6')
floor_bay(-81,11,19,13,11,3,'e1e0d5','e8e6da')
plates.append(['致远楼','Entry',-79.73,8.39,18.32,5.2,-1,.97])
skyline(south)

# Buildings from the owner's auxiliary campus group, transformed independently.
def auxiliary(key,x,q,width,depth,height,angle=0):
    entries=[]
    for p in doc['meshes'][34]['primitives']:
        m=p['material']
        for ident,start,end in parts['ranges']['34'].get(str(m),[]):
            if ident==key and end>start:
                f=accessor(p['indices'])[start:end]
                v=accessor(p['attributes']['POSITION'])[f]+centers[34]
                v[:,:,::2]=v[:,:,::2]@matrix(-9)
                entries.append((m,v))
    allv=np.concatenate([v for m,v in entries]).reshape(-1,3)
    lo,hi=allv.min(axis=0),allv.max(axis=0)
    for m,v in entries:
        v=(v-(hi+lo)*.5)*([width,height,depth]/(hi-lo))
        v[:,:,::2]=v[:,:,::2]@matrix(angle)+[x,q]
        v[:,:,1]+=height*.5
        draw(m,v)
        if m not in (27,35,36,55,66):
            mass(v.reshape(-1,3),np.arange(v.size//3).reshape(-1,3))
    path(None,rect(x,q,width,depth,angle))
    footings.append([x,q,width,depth,angle,height])


for params in [(227,-232,-246,16,12,5,3),(228,-218,-279,17,12,5,3),
               (232,-88,69,30,21,5,0),(233,-227,519,18,11,6,3),
               (230,218,-460,40,22,14,0),(231,219,-538,38,33,17,0),
               (19,-66,14,15,11,8,10),
               (16,-147,-254,17,7,3,16),(15,242,-68,9,9,6,0),
               (40,-211,505,28,14,13,0),(24,244,265,14,7,5,0),
               (22,-104,192,29,9,7,0),(25,-84,230,28,11,6,0)]:
    auxiliary(*params)



def drum(x,z,r,rotunda=True):
    # Circular teaching pavilion, glazed podium and a ribbed annular cap.
    for i in range(32):
        a,b=pi*i/16,pi*(i+1)/16
        def point(t,s):return [x+s*cos(t),z+s*sin(t)]
        u,v=point(a,r),point(b,r)
        for j in range(4):
            base=3.57*j
            beam('597b88',u,v,.26,base+.96,2.15)
            beam('e2e2dc',u,v,.57,base+.05,.95)
            beam('e8e6dc',u,v,.52,base+3.11,.52)
            beam('a3abad',u,v,.31,base+2.34,.07)
        box('ecede9',*u,.25,.24,.02,14.43)
        p=np.array([[x,14.41,z],[u[0],14.41,u[1]],[v[0],14.41,v[1]]])
        draw('bfc9c7',p)
        mass(p,[[0,1,2]])
        beam('e8e9e6',point(a,r+.29),point(b,r+.29),.63,14.43,.66)
        if rotunda:
            beam('b7c6c9',point(a,r+.02),point(b,r+.02),.144,16.71,.22)
            if not i%4:box('949ea0',*u,.17,.17,14.38,2.31)
            beam('dce1e0',point(a,r),point(a,r*.59),.097,16.69,.16)
    dot('bcbeb1',x,z,r+1.47)


landmarks(south,floor_bay,drum)
for j in range(2):
    x=243-j*28
    for q in [-44]:
        box('dce2db',x,q,8.83,4.89,0,2.96,solid=True)
        box('618194',x,q,9.13,5.1,2.86,.31)
# Narrow returns and screened bridges define the east residence courts.
for x,q,w,d,n,a in [(192,-215,37,11,6,0),(221,-227,10,21,6,0),
                    (211,5.6,12,19,6,0),(232,-316,15,12,5,0),
                    (205,-321,22,12,6,0),(143,-318,20,11,6,0)]:
    floor_bay(x,q,w,d,a,n,'dadeda','e9ede7','dorm')
# Add short paths to the courtyards, preserving the vista down the avenue.
for x,q,w in [(199,-221,48),(181,-361,52),(172,42,63),(-94,-65,70),(-158,457,53)]:
    for v in [-1,1]:
        footpath([(x-w*.5,q+v*3),(x+w*.5,q+v*3)],1.47)
    for i in range(int(w/4.6)):
        zz=q+(-1 if i%2 else 1)*.62
        dot('6c963c',x-w*.45+i*4.6,zz,1.24)
# Stadium seating bands, shelter peaks and lane markings.
for row in range(8):
    for block in range(5):
        x=-237.2-row*1.55
        q=-57+block*18
        box(['e98b39','5ac7df','c24233','56c1dd','eb8937'][block],
             x,q,.87,17.69,0.53+row*.54,.15)
for i in [-1,0,1]:
    x=-244
    z=-21+6.42*i
    corners=rect(x,z,12.2,6.37)
    for j,(a,b) in enumerate(zip(corners,np.roll(corners,-1,axis=0))):
        draw('f7f6ee',[[x,10.1,z],[a[0],7.64,a[1]],[b[0],7.64,b[1]]])
# A few repeated fixtures bring scale to the pedestrian routes.
for x,q,w,d,step in [(-63,132,303,0,24),(-234,181,461,0,30),(-243,-389,478,0,30),
                     (136,-178,0,286,24),(124,-151,0,236,24),(-110,0,0,120,21),
                     (-53,427,0,84,21),(47,362,0,153,21),(9,-216,0,184,21),(52,-216,0,184,21)]:
    for t in np.arange(0,max(w,d),step):
        u=x+t if w else x
        v=q+t if d else q
        if abs(u+27)<8 or abs(u-32)<14:continue
        box('687673',u,v,.17,.17,0,5.27)
        box('626e6f',u,v,.36,.36,0,.56)
        box('cbd1c8',u+.36,v,1.03,.49,5.26,.19)
        box('f9edc5',u+.56,v,.63,.34,5.14,.14)

# Prepare the collision grid before placing trees. Decorative details do
# not become invisible columns. Only solid roof surfaces stop a traversal.
floor=ndi.grey_closing(floor,(2,2))
subgrade=floor.copy()
floor=np.maximum(floor,structural)
floor[floor<.36]=0
shelf[shelf<.2]=0
land=np.asarray(walk).copy()
land[shelf>0]=4
ramp=(shelf>0)&(shelf<6.32)
floor[ramp]=np.maximum(floor[ramp],shelf[ramp])
shelf[ramp]=0
zz,xx=np.indices(grid_shape)
footprint=envelope(xx-359.5,zz-799.5,.56)
# Remove the shared seam at an occupied wing. Reject any unexpected
# intersection with the inner room before emitting the field.
overlap=(floor>.5)&envelope(xx-359.5,zz-799.5,-.75)
if overlap.any():
    rows,columns=np.where(overlap)
    raise AssertionError(('Wing obstruction',columns.min()-360,columns.max()-360,rows.min()-800,rows.max()-800,len(rows)))
floor[footprint]=0
# The final riser meets the landing on both sides. Preserve a climb
# of at most two quarter units per step even at the edge of a cell.
for n in range(7):
    for q in (118-n,189+n):
        section=floor[800+q,327:339]
        section[section>0]=np.maximum(section[section>0],6.-.42*n)
heights=np.rint(floor*4).clip(0,254).astype('u1')
subgrade[subgrade<.36]=0
subgrade[ramp]=floor[ramp]
subgrade[footprint]=0
profile=np.rint(subgrade*4).clip(0,254).astype('u1')
decks=(shelf>0).astype('u1')*25
seedlings=(np.asarray(garden)>0)&~footprint&(floor<.33)&(land==0)
space=ndi.distance_transform_edt(seedlings)
occupied=np.zeros((1600,720),bool)
for j,i in zip(*np.where((space>2.15)&(rng.random(space.shape)<.062))):
    if occupied[j,i]: continue
    x=i-359.5
    q=j-799.5
    if abs(x)>260 or q>538 or q<-703 or (q<-411 and abs(x)<206 and q>-632):continue
    size=min(rng.uniform(1.46,3.47),space[j,i]*.92)
    color=int(rng.choice(7,p=[.21,.23,.19,.054,.028,.26,.028]))
    height=round(rng.uniform(2.,3.81)*size,2)
    canopy.append((x,q,round(size,2),height,color))
    gap=max(3,round(size*1.65))
    occupied[j-gap:j+gap+1,i-gap:i+gap+1]=True
for sign in [-1,1]:
    for z in np.arange(-376,534,9.6):
        if abs(z-160)<18:continue
        canopy.append((257*sign,round(z,2),3.36,8.86,int(rng.integers(3))))
    for x in np.arange(-241,245,8):
        if min(abs(x+27),abs(x-32))>15:
            canopy.append((int(x),160+sign*20,2.72,6.6,int(rng.integers(3))))
        if abs(x-33)>31:canopy.append((int(x),543,3.32,7.85,int(rng.integers(3))))
        canopy.append((int(x),-392,3.32,7.85,int(rng.integers(3))))
# Keep trees clear of built forms, bridge ramps, landing zones and the
# first view at each arrival point. Decorative hedges have no solid trunk.
arrival=json.loads(subprocess.check_output(['node','--input-type=module','-e',
    'import {schoolPlaces,campusDistricts} from "./shared/places.mjs";console.log(JSON.stringify([...schoolPlaces.map(p=>p.slice(1,3)),...campusDistricts.map(p=>p.slice(0,2))]))']))
clearance=ndi.distance_transform_edt(~((floor>.34)|footprint|(decks>0)))
trees=[]
trunks=bytearray()
occupied=set()
for x,q,r,h,i in canopy:
    if abs(x-32)<4.15 and 2.4<q<33:continue
    if abs(x+27)<8 and 85<q<224:continue
    if clearance[int(q+800),int(x+360)]<r*.82+.54:continue
    if any((x-u)**2+(q-v)**2<max(3.7,r+1.5)**2 for u,v in arrival):continue
    # Repeated rows share a planting site. Draw and collide with it once.
    cell=(round(x*4),round(q*4))
    if cell in occupied:continue
    occupied.add(cell)
    x,q,r,h=round(x*32)/32,round(q*32)/32,round(r*50)/50,round(h*16)/16
    if h>=3.0:
        trunks.extend(struct.pack('<HHBB',round((x+360)*32),round((q+800)*32),round(r*50),round(h*16)))
    trees.append((x,q,r,h,i))
canopy=trees
# A compact occlusion field for the aerial view, exterior and first person.
shade=floor.copy()
for x,z,w,d,a,h in footings:
    t=rect(x,z,w,d,a)
    mass(np.column_stack([t[:,0],np.full(4,h),t[:,1]]),sq,layer=shade)
for x,q,r,h,variant in canopy:
    i,j=int(x+360),int(q+800)
    reach=math.ceil(r)
    roi=shade[j-reach:j+reach+1,i-reach:i+reach+1]
    v,u=np.ogrid[-reach:reach+1,-reach:reach+1]
    roi[:]=np.maximum(roi,np.where((u*u+v*v)<r*r,h*.9,0))
shadow=np.zeros_like(shade)
for offset in range(1,38):
    delta=np.roll(shade,(-int(round(offset*.45)),-offset),axis=(0,1))
    shadow=np.maximum(shadow,np.clip((delta-offset*1.47)/1.5,0,1))
occ=np.minimum(1.,ndi.gaussian_filter(np.clip(shade*.34,0,1),1.76))
shadow=np.rint(255*np.clip(1-.4*ndi.gaussian_filter(shadow,.85)-.32*occ,0,1)).astype('u1')
triangle_count=0
for (kind,mat),buffers in triangles.items():
    points=np.concatenate(buffers)
    triangle_count+=len(points)
    points[:,:,1]+=1.
    if kind.startswith('swan') or kind=='tram':
        chunks[kind,0,0].append((points,mat))
        continue
    loc=np.floor(points.mean(axis=1)[:,::2]/142).astype(int)
    ids=(loc[:,0]+16)*100+loc[:,1]+16
    for k in np.unique(ids):
        chunks[kind,int(k//100)-16,int(k%100)-16].append((points[ids==k],mat))


payload,table=[],[]
for (kind,_,_),part in chunks.items():pack(part,kind)
assert sum(t[2] for t in table)==triangle_count*3
assert len(palette)<=256,len(palette)
# Preserve surface semantics in the binary without distributing source GIS
# images, labels or any dependency on a remote map server.
extra=dict(paths=paths,trees=canopy,materials=custom_colors,triangles=triangle_count)
header=json.dumps([table,palette,plates,extra],separators=(',',':')).encode()
blob=struct.pack('<I',len(header))+header+b''.join(payload)+shadow.tobytes()
out=gzip.compress(blob,compresslevel=7,mtime=0)
Path('public/university.bin').write_bytes(out)
print('Triangles',triangle_count,'batches',len(table),'packed',len(out),'colors',len(palette),
      'trees',len(canopy),'paths',len(paths),flush=True)
danger=ndi.maximum_filter(heights,size=5)
routes=((danger[2::4,2::4]>1)|(land[2::4,2::4]==1)).astype('u1')
zz,xx=np.indices(routes.shape)
routes[envelope(xx*4-358,zz*4-798,2.3)]=1
src='// Generated by scripts/pack-campus.py. No geographic metadata.\n'
for name,arr in [('elevation',heights),('profile',profile),('decks',decks),('terrain',land),('routeMask',routes)]:
    src+='export const '+name+'="'+encode(arr)+'";\n'
    print(name,len(encode(arr)),int(np.count_nonzero(arr)),arr.max())
# Raster data remains useful for aerial display and conservative routing.
# Only the imported terrain uses a raster during collision detection.
src+='export const volumes='+json.dumps(volumes,separators=(',',':'))+';\n'
src+='export const trunks="'+base64.b64encode(zlib.compress(bytes(trunks),9)).decode()+'";\n'
print('Structural volumes',len(volumes),'Trunks',len(trunks)//6)
Path('shared/school-data.mjs').write_text(src,encoding='utf8')
Path('work').mkdir(exist_ok=True)
np.savez_compressed('work/field.npz',elevation=heights,decks=decks,terrain=land)
