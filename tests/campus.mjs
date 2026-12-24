import assert from 'node:assert/strict';
import {SCHOOL, schoolPlaces, activeDistrict, schoolFocus, schoolField, schoolRay, CENTER} from '../shared/campus.mjs';
import {schoolGraph} from '../shared/university-nav.mjs';
import {itinerary,beginTour,advanceTour} from '../shared/tour.mjs';
import {FIRST_DROP,DROP_EVERY,describeDrop} from '../shared/variants.mjs';
import {advanceBody,lakeBody,supportAt} from '../shared/skyway.mjs';
import {walkable,spawnSpot} from '../shared/combat.mjs';

assert.equal(new Set(itinerary).size,schoolPlaces.length);
assert.equal(schoolPlaces.length,14);
const {ground,span,land}=schoolField();
for(const field of [ground,span,land])assert.equal(field.length,720*1600);
assert(schoolGraph().n>56000);
for(const [name,x,z] of schoolPlaces){
 assert.equal(supportAt(x,z+CENTER,28,.31,SCHOOL),1,name);
 assert(walkable([x,2.72,z+CENTER,0],.31,SCHOOL),name)
}

// Follow the hints through all stamp locations without adjusting position.
for(const hz of [60,120]){
 const [,x,z]=schoolPlaces[itinerary[0]];
 const body=lakeBody(x,z+CENTER,1,SCHOOL);
 const t=beginTour(x,z+CENTER);
 let peak=1,length=0;
 for(let i=0;i<hz*640&&t.i<t.order.length;i++){
  const [gx,gz]=t.path[1];
  const px=body.x,pz=body.z,dx=gx-px,dz=gz-pz;
  const f=Math.min(1,8.35/hz/(Math.hypot(dx,dz)||.001));
  advanceBody(body,dx*f,dz*f,1/hz,0,false);
  peak=Math.max(peak,body.y);length+=Math.hypot(body.x-px,body.z-pz);
  assert(walkable([body.x,body.y+1.72,body.z,0],.28,SCHOOL));
  advanceTour(t,body.x,body.z)
 }
 assert.equal(t.i,14,'Blocked near '+schoolPlaces[t.order[t.i]]?.[0]);
 assert.equal(peak,7.4);
 assert(length>2100&&length<4900);
 console.log('Full walk',hz,'Hz',length.toFixed(2),'metres',t.i,'stamps')
}

const z=CENTER+154;
assert(Math.abs(schoolRay([-27,9.12,z],[0,-1,0],60)-1.72)<.001);
assert(Math.abs(schoolRay([-27,2.72,z],[0,1,0],60)-4.11)<.001);
assert(schoolRay([-27,2.72,z],[1,0,0],60)>3);
assert(schoolRay([-27,9.12,z],[1,0,0],60)>3);

// Changing the district shifts fresh spawns and pickups. It never resets
// a player's pose or alters the match turn used to validate their packets.
for(const seconds of [30,60,120,300])for(let turn=1;turn<=4;turn++){
 const room={turn,mapId:SCHOOL,seconds,began:5000,ends:5000+seconds*1000,supply:1,wave:-1};
 const visited=new Set();
 for(let wave=0;wave<15;wave++){
  const now=room.began+FIRST_DROP+wave*DROP_EVERY;
  const pad=describeDrop(room,now);
  if(now>=room.ends){assert.equal(pad,null);continue}
  assert.equal(pad.wave,wave);assert(pad.live);
  const district=activeDistrict(room,now);
  const [x,z]=schoolFocus(district);
  assert(Math.hypot(pad.x-x,pad.z-z-CENTER)<9);
  assert(walkable([pad.x,2.72,pad.z,0],.49,SCHOOL));
  for(const mode of ['ffa','team']){
   const me={pid:'a',hp:100,deaths:1,team:0};
   const p=spawnSpot([me],me,mode,SCHOOL,district);
   assert(Math.hypot(p[0]-x,p[2]-z-CENTER)<16);
   assert(walkable([...p.slice(0,3),0],.34,SCHOOL))
  }
  visited.add(district)
 }
 assert.equal(visited.size,seconds===300?4:1)
}
console.log('All district and pickup rotations passed')

// Every directed pair must also work without the scripted tour.
let paths=0,failed=0;
for(const [i,[,x,z]] of schoolPlaces.entries())for(const j of schoolPlaces.keys()){
 if(i===j)continue;
 const q=lakeBody(x,z+CENTER,1,4),tour=beginTour(q.x,q.z,[j]);
 let stuck=0;
 for(let f=0;f<15700&&!tour.i;f++){
  const [gx,gz]=tour.path[1],dx=gx-q.x,dz=gz-q.z,d=Math.hypot(dx,dz);
  const scale=Math.min(1,8.35/60/Math.max(d,.001));
  const a=q.x,b=q.z;
  advanceBody(q,dx*scale,dz*scale,1/60,0,false);
  if(!walkable([q.x,q.y+1.72,q.z,0],.28,4))throw new Error('Invalid school pose');
  advanceTour(tour,q.x,q.z);
  stuck=Math.hypot(q.x-a,q.z-b)<.005?stuck+1:0;
  if(stuck>32)break;
 }
 if(!tour.i){
  if(failed++<12)console.log('blocked',i,j,q.x.toFixed(2),(q.z-CENTER).toFixed(2),tour.path.slice(0,3))
 }
 paths++;
}
console.log({paths,failed});
assert.equal(failed,0);
assert.equal(paths,schoolPlaces.length*(schoolPlaces.length-1));
