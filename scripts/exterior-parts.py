"""Re-index source material batches without modifying the original scene."""
from pathlib import Path
import struct
import json
import hashlib
import sys
import numpy as np

root = Path(sys.argv[1]).resolve()
sys.path.insert(0, str(root/'scripts'))
sys.dont_write_bytecode = True
import build_campus_glb as model
src = model.GLB_OUT_PATH.read_bytes()
end = 20 + struct.unpack_from('<I',src,12)[0]
doc = json.loads(src[20:end])
data = json.loads(model.ARCH_JSON_PATH.read_text(encoding='utf-8-sig'))
edu = {b['id']:b for b in json.loads(model.EDU_JSON_PATH.read_text(encoding='utf-8-sig'))}
clearance = model.build_campus_clearance_data(data)
parts = {34:model.MeshAccumulator('Campus_Buildings'),29:model.MeshAccumulator('Campus_Entrance_Plazas')}
ranges = {k:{} for k in parts}
def counts():
    return {(i,key): len(b.indices)//3 for i,p in parts.items() for key,b in p.buckets.items()}

for i,b in enumerate(data['buildings']):
    key = int(b['id'][-3:])
    if key in (1,2,3,4,5,6,21) or b['zone']=='skyline': continue
    before = counts()
    model._emit_articulated_campus_building(parts[34],parts[29],b,i,edu.get(b['id']),clearance)
    for (idx,mat),hi in counts().items():
        lo=before.get((idx,mat),0)
        if hi>lo:
            ranges[idx].setdefault(mat,[]).append([key,lo,hi])

# Reject stale indices: source geometry must exactly match the builder.
out = {}
for i,p in parts.items():
    out[i]={}
    for prim in doc['meshes'][i]['primitives']:
        mat = doc['materials'][prim['material']]['name']
        if mat not in p.buckets:continue
        a = doc['accessors'][prim['attributes']['POSITION']]
        b = doc['bufferViews'][a['bufferView']]
        pos = np.frombuffer(src,'<f4',3*a['count'],end+8+b.get('byteOffset',0)+a.get('byteOffset',0))
        expected = np.array(p.buckets[mat].positions,dtype='<f4')
        assert len(pos)>=len(expected) and np.array_equal(pos[:len(expected)],expected),(i,mat,len(pos),len(expected),pos[:3],expected[:3])
        out[i][prim['material']]=ranges[i][mat]
    print(i,len(out[i]),sum(len(j) for j in out[i].values()))
Path('scripts/exterior-parts.json').write_text(json.dumps({'sha':hashlib.sha256(src).hexdigest(),'ranges':out},separators=(',',':')),encoding='utf-8')
