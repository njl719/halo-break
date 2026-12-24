import assert from 'node:assert/strict';
import {facadeView} from '../client/framing.mjs';
import {buildings,inWorld,frontZ} from '../shared/interiors.mjs';
import {CENTER,schoolRay} from '../shared/campus.mjs';

let count=0;
for(const b of buildings){
 const preview=facadeView(b);
 assert.equal(facadeView(b),preview);
 assert.equal(preview.hide.includes(b),false);
 const [u,y,v,tx,ty,tz,fov]=preview.frame;
 assert.ok([u,y,v,tx,ty,tz,fov].every(Number.isFinite));
 const [x,z]=inWorld(b,u,v);
 assert.ok(Math.abs(x)<350&&Math.abs(z-CENTER)<790,b.title);
 for(const a of [-.85,0,.85]){
  const [px,pz]=inWorld(b,b.X*a,frontZ(b,b.X*a)+.25);
  for(const h of [2.15,b.roof*.55,b.roof-.54]){
   const dx=px-x,dy=h-y,dz=pz-z,L=Math.sqrt(dx*dx+dy*dy+dz*dz);
   assert.ok(schoolRay([x,y,z],[dx/L,dy/L,dz/L],L)>=L-.261,b.title);
   count++
  }
 }
 assert.ok(preview.hide.length<=2,b.title);
}
console.log('Exterior previews',buildings.length,'clear background checks',count);
