// Extract local-space meshes from the owner's texture-free campus model.
// Usage: node scripts/pack-landmarks.mjs /path/to/campus.glb
// The compact lakeside arena uses these independent meshes. The full campus is packed separately.
import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
const stream=readFileSync(process.argv[2]);
assert.equal(stream.toString('ascii',0,4),'glTF');
const stop=20+stream.readUInt32LE(12);
const doc=JSON.parse(stream.toString('utf8',20,stop));
const start=stop+8;
function read(index,type){
 const a=doc.accessors[index],b=doc.bufferViews[a.bufferView];
 assert(!b.byteStride&&!a.sparse);
 const count=a.count*(a.type==='VEC3'?3:1);
 assert.equal(a.type,type);
 const Typed=({5123:Uint16Array,5125:Uint32Array,5126:Float32Array})[a.componentType];
 return new Typed(stream.buffer,start+stream.byteOffset+(b.byteOffset||0)+(a.byteOffset||0),count);
}
const names=['Library_4in1','Zhiyuan_Building','Zhiyuan_Plaza_Monument','BlackSwan_0','T1_Tram','Gym_MultiFunction','CentralAxisGate'];
const payload=[],table=[];
for(const name of names){
 const matches=doc.meshes.filter(m=>m.name===name||m.name.endsWith('_'+name));
 assert.equal(matches.length,1,name);
 const {primitives}=matches[0];
 const all=[],indices=[],ids=new Map();
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(const p of primitives){
  assert.equal(p.mode,4);
  const v=read(p.attributes.POSITION,'VEC3'),t=read(p.indices,'SCALAR');
  const local=[];
  for(let i=0;i<v.length;i+=3){
   const vertex=[v[i],v[i+1],v[i+2],p.material];
   for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],vertex[j]);hi[j]=Math.max(hi[j],vertex[j])}
   const key=vertex.join(',');
   if(!ids.has(key)){ids.set(key,all.length);all.push(vertex)}
   local.push(ids.get(key));
  }
  for(const idx of t)indices.push(local[idx]);
 }
 assert(all.length<65535&&indices.length%3===0);
 const extent=hi.map((m,i)=>m-lo[i]);
 // Each axis has independent 16-bit precision. Faces retain the authored order.
 const part=Buffer.alloc(7*all.length+2*indices.length);
 all.forEach((v,i)=>{
   for(let j=0;j<3;j++)part.writeUInt16LE(Math.round((v[j]-lo[j])*65535/extent[j]),2*(j*all.length+i));
   part[6*all.length+i]=v[3];
 });
 indices.forEach((idx,i)=>part.writeUInt16LE(idx,7*all.length+i*2));
 payload.push(part);table.push([name,all.length,indices.length,extent]);
 console.log(name,all.length,'vertices',indices.length/3,'triangles');
}
const colors=doc.materials.map(m=>m.pbrMetallicRoughness.baseColorFactor.slice(0,3));
const meta=Buffer.from(JSON.stringify([table,colors])),size=Buffer.alloc(4);
size.writeUInt32LE(meta.length);
const data=Buffer.concat([size,meta,...payload]),out=gzipSync(data,{level:9});
assert(gunzipSync(out).equals(data));
writeFileSync('public/campus.bin',out);
console.log('Source',stream.length,'packed',out.length);
