import assert from 'node:assert/strict';
import {SHOW_LENGTH,leadPose,footTarget,pawTarget} from '../client/encore.mjs';
// Check the full choreography on a finer grid than a high-refresh monitor.
let frames=0,narrow=Infinity,maxStretch=0,maxStep=0;
for(const quiet of [false,true]){
 const prev=new Map();
 for(let i=0;i<=SHOW_LENGTH*240;i++){
  const t=i/240,pose=leadPose(t,quiet);
  const feet=[-1,1].map(s=>footTarget(pose,s));
  const gap=.262+feet[1].x-feet[0].x;
  narrow=Math.min(gap,narrow);assert.ok(gap>.256,'shoes intersect');
  for(const s of [-1,1]){
   const wrist=pawTarget(pose,s),shoe=footTarget(pose,s);
   const stretch=Math.hypot(wrist.x-.218*s,wrist.y-1.219,wrist.z-.002);
   maxStretch=Math.max(maxStretch,stretch);assert.ok(stretch<.625);
   const pos=[wrist.x,wrist.y,wrist.z,shoe.x,shoe.forward,shoe.up];
   const before=prev.get(s)||pos;
   const delta=pos.map((v,k)=>Math.abs(v-before[k]));
   maxStep=Math.max(...delta,maxStep);
   assert.ok(delta.every(d=>d<.041),'discontinuous wrist or ankle');
   if(quiet)assert.ok(delta.every(d=>d<1e-9));
   prev.set(s,pos)
  }
  if(quiet){
   assert.equal(pose.turn,0);assert.equal(pose.floorLift,0);assert.equal(pose.heart,1)
  }
  if(t>8.6)assert.ok(pose.heart>.93&&pose.closed);
  frames++
 }
}
assert.equal(leadPose(SHOW_LENGTH).turn,2*Math.PI);
console.log({frames,narrow,maxStretch,maxStep});
