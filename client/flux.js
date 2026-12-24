
// The same three Sculta solids drive the wrist generator and arena beacons.
const fluxKits=[],monuments=[];
function makeCore(parent,index){
 const palette=[0x11203c,0x8599aa,[0xff792e,0xff5232,0xffb737,0x9b6aff][index],[0x66fff3,0xffd099,0xffe990,0x80f1ff][index],0xffefd0];
 let root=group(parent),set={root};
 for(let [name,[positions,triangles,slots]] of Object.entries(rotorMesh)){
  const geo=new T.BufferGeometry(),colors=new Float32Array(slots.length*3);
  const shades=palette.map((x,k)=>new T.Color(x).multiplyScalar(k>=3?1.7:.93));
  slots.forEach((color,i)=>shades[color].toArray(colors,i*3));
  geo.setAttribute('position',new T.Float32BufferAttribute(positions.map(p=>p*.0001),3));
  geo.setAttribute('color',new T.BufferAttribute(colors,3));geo.setIndex(triangles);geo.computeVertexNormals();
  const piece=new T.Mesh(geo,name==='spark'?lit:mat);root.add(piece);set[name]=piece
 }
 return set
}
function registerCore(){
 for(let [i,g] of guns.entries()){
  const item=makeCore(g.model,i);
  item.root.position.set(-.103,.014,.283);
  item.root.rotation.set(.041,-1.22,.06,'YXZ');item.root.scale.setScalar(.069);
  fluxKits.push(item)
 }
 for(let [z,yaw,variant] of [[-33.5,0,0],[9,pi,1]]){
  const device=makeCore(world,variant);
  device.root.position.set(0,10.34,z);device.root.rotation.y=yaw;
  device.root.scale.setScalar(2.73);monuments.push(device)
 }
}
function motionCore(dt){
 let part=fluxKits[slot];if(!part)return;
 for(let obj of monuments){obj.wheel.rotation.z+=dt*.39;obj.spark.rotation.z-=dt*.2}
 const speed=reload>0?-9:.45+heat*6+kick*9;
 part.wheel.rotation.z+=dt*speed;part.spark.rotation.z-=dt*speed*.5;
 part.spark.scale.setScalar(1+.078*kick);
 part.root.position.z=.283+.013*kick
}
