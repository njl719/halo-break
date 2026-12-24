import assert from 'node:assert/strict';
import {buildVolumes} from '../shared/volumes.mjs';
import {schoolTrees,schoolRay,schoolFloor,schoolPlaces,CENTER} from '../shared/campus.mjs';
import {schoolStep,groundLink,schoolGraph} from '../shared/university-nav.mjs';
import {advanceBody,lakeBody} from '../shared/skyway.mjs';
import {smoothPath} from '../client/smoothing.mjs';

const tree={x:-5,z:11,r:3,h:8},field=buildVolumes([],0,[tree]);
const height=tree.h*.535,base=tree.r*.53*.22;
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,[a,b]);
for(const y of [0,.25,.62,1]){
 const radius=base*(1-y*.5);
 for(let k=0;k<32;k++){
  const t=k*Math.PI/16,dx=Math.cos(t),dz=Math.sin(t);
  const from=[tree.x-7*dx,1+y*height,tree.z-7*dz];
  const v=[dx,0,dz];
  close(field.trace(from,v,10),7-radius);
  close(field.trace(from,v,3),3);
  close(field.trace([tree.x,1+y*height,tree.z],v,10),0)
 }
}
close(field.trace([-5,10,11],[0,-1,0],30),9-height);
close(field.trace([-5+base*.75,10,11],[0,-1,0],30),9-height*.5);
close(field.trace([-5+base,10,11],[0,1,0],30),30);
close(field.trace([-5,0,11],[0,1,0],30),1);
const all=schoolTrees();assert(all.length>3000);
for(const t of all){
 assert(schoolFloor(t.x,t.z,1.01,.31)>2.5);
 assert.equal(schoolRay([t.x,1.5,t.z],[1,0,0],1),0)
}
for(const [,x,q] of schoolPlaces){
 assert(all.every(t=>Math.hypot(x-t.x,q+CENTER-t.z)>3.6))
}
// A peer crossing a trunk should use a network sample, never a midpoint in wood.
const t=all.find(t=>[1,-1].every(i=>schoolFloor(t.x+i,t.z,1.01,.35)===1));
const at=(x,z)=>[x,2.72,z,0,0,0,0,0,0,0,0,0,0,0,0];
assert(!smoothPath(at(t.x-1,t.z),at(t.x+1,t.z),4));
const runner=lakeBody(t.x-1,t.z,1,4,true);
for(let i=0;i<20;i++)advanceBody(runner,6/60,0,1/60,0,false);
assert(runner.x<=t.x-.31);
// The previously occluded west planter exit must be accessible to a bot.
assert(schoolGraph().n>56000);
const a=[21.64,-190.7],b=[33,-165],step=schoolStep(a,b);
assert(groundLink(a,step)&&Math.hypot(a[0]-step[0],a[1]-step[1])>1);
console.log('Trunks',all.length,'ray tests, near contact, interpolation and planter exit verified.');
