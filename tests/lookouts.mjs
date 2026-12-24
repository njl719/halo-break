import assert from 'node:assert/strict';
import {buildings,buildingAt,inHouse,levelY} from '../shared/interiors.mjs';
import {advanceBody,lakeBody,lakeClear,lakeRange,supportAt} from '../shared/skyway.mjs';
import {SCHOOL} from '../shared/campus.mjs';
import {visitPose} from '../client/lookout.mjs';

let tested=0,roofs=0,shortest=Infinity;
for(const h of buildings)for(let n=0;n<=h.count;n++){
 const {x,y,z,yaw,pitch}=visitPose(h,n),eye=[x,y+1.72,z],cp=Math.cos(pitch);
 const ray=[-Math.sin(yaw)*cp,Math.sin(pitch),-Math.cos(yaw)*cp];
 const name=h.title+' '+n,roof=n===h.count;
 assert([x,y,z,yaw,pitch].every(Number.isFinite),name);
 assert.equal(y,levelY(n));
 assert(lakeClear([...eye,0],.31,SCHOOL),name);
 assert(Math.abs(supportAt(x,z,y+.01,.31,SCHOOL,true)-y)<.035,name);
 const sight=lakeRange(eye,ray,SCHOOL,true,100);
 assert(sight>(roof?9:2.25),name+' '+sight);
 if(roof){
  roofs++;shortest=Math.min(sight,shortest);
  const ledge=lakeBody(x,z,y,SCHOOL,true);
  for(let j=0;j<118;j++){
   advanceBody(ledge,-Math.sin(yaw)*5.48/120,-Math.cos(yaw)*5.48/120,1/120,0,j===7)
  }
  assert.notEqual(buildingAt(ledge.x,ledge.z,.279),h,name+' edge')
 }
 tested++
}
const hall=buildings[2],entry=visitPose(hall,hall.count);
const r=lakeBody(entry.x,entry.z,entry.y,SCHOOL,true);
// Walk from the overlook to the centre of the roof, and back underneath the sign.
for(const s of [-1,1]){
 for(let j=0;j<144;j++)advanceBody(r,0,s*4.85/120,1/120,0,false);
 const [,z]=inHouse(hall,r.x,r.z);
 assert(r.ground&&Math.abs(r.y-entry.y)<.01);
 assert(s<0?z<.5:z>5.9,z)
}
assert.equal(roofs,32);assert.equal(tested,208);
console.log('Valid entrances',tested,'roofs',roofs,'shortest roof sight',shortest.toFixed(2),'m. Sign underpass clear both ways.');
