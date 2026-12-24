import assert from 'node:assert/strict';
import {buildings,planOf,levelY,LEVEL,inWorld,inHouse,buildingAt,entrances,frontZ,houseRay} from '../shared/interiors.mjs';
import {advanceBody,lakeBody,lakeClear,supportAt,lakeRange} from '../shared/skyway.mjs';
import {SCHOOL} from '../shared/campus.mjs';
const tally={flights:0,entries:0,descents:0,leaps:0,rays:0,crossings:0},errors=[];
function check(value,...reason){
 if(!value)errors.push(reason)
}
function dir(h,u,v){return [u*h.c+v*h.s,0,v*h.c-u*h.s]}
function actor(h,u,v,n){
 const [x,z]=inWorld(h,u,v);return lakeBody(x,z,levelY(n),SCHOOL)
}
function walk(h,p,du,dv,ticks,jump=false,step=1/60){
 const [vx,,vz]=dir(h,du,dv);
 for(let j=0;j<ticks;j++){
  advanceBody(p,vx*step,vz*step,step,0,jump&&j===0);
  if(!lakeClear([p.x,p.y+1.72,p.z,0],.307,SCHOOL)){
   check(false,h.title,'invalid',p.y,...inHouse(h,p.x,p.z));break
  }
 }
 return inHouse(h,p.x,p.z)
}
const near=(a,b)=>Math.abs(a-b)<.04;
for(const h of buildings){
 for(const [x,z,u,v] of entrances(h)){
  const p=actor(h,x+u*1.06,z+v*1.06,0);
  const [l,a]=walk(h,p,-u*5,-v*5,26);
  check((l-x)*u+(a-z)*v<-.85,h.title,'entry',x,z,l,a);
  const [r,b]=walk(h,p,u*5,v*5,26);
  check((r-x)*u+(b-z)*v>.77,h.title,'exit',x,z,r,b);
  tally.entries++
 }
 for(const r of h.ramps)for(let n=0;n<h.count;n++){
  const p=actor(h,r.low,r.z,n),speed=n%2?8.33:4.8;
  const ticks=Math.round(Math.abs(r.high-r.low)/speed*60);
  const [u]=walk(h,p,r.sign*speed,0,ticks);
  check(Math.abs(u-r.high)<.1&&near(p.y,levelY(n+1))&&p.ground,h.title,'up',n,p.y,u,r.high);
  tally.flights++;
  const [a]=walk(h,p,-r.sign*speed,0,ticks);
  check(Math.abs(a-r.low)<.1&&near(p.y,levelY(n))&&p.ground,h.title,'down',n,p.y,a,r.low);
  tally.descents++
 }
 for(const f of planOf(h).floors){
  const n=f.n,y=f.y;
  const [fx,fz]=inWorld(h,0,h.Z-1.11,y);
  check(lakeClear([fx,y+1.72,fz,0],.31,SCHOOL)&&near(supportAt(fx,fz,y+.05,.31,SCHOOL),y),h.title,'free',n);
  if(!n)continue;
  const [x,z]=inWorld(h,.22,h.lane);
  const origin=[x,y+1.68,z];
  for(const d of [-1,1]){
   if(d>0&&f.top)continue;
   check(near(lakeRange(origin,[0,d,0],SCHOOL),d<0?1.68:LEVEL-1.68-.21),h.title,'floor',n,d);
   tally.rays++
  }
  const window=f.top?{at:0}:f.apertures.find(a=>a.axis===0&&a.sign===1&&!a.door&&Math.abs(a.at)<1.5);
  if(!window)continue;
  const edge=frontZ(h,window.at);
  const p=actor(h,window.at,edge-.79,n);
  if(!lakeClear([p.x,y+1.72,p.z,0],.31,SCHOOL))continue;
  const sight=dir(h,0,1);
  check(houseRay([p.x,y+1.63,p.z],sight,2.6)>1,h.title,'window beam',n);
  check(houseRay([p.x,y+.34,p.z],sight,2.6)<.85,h.title,'sill',n);
  walk(h,p,0,4.6,17);
  const q=inHouse(h,p.x,p.z);
  check(q[1]<edge-.3,h.title,'auto vault',q);
  const exit=walk(h,p,0,5.5,31,true);
  check(exit[1]>edge+.6,h.title,'window',n,exit,p.y);
  walk(h,p,0,0,135);
  const target=buildingAt(p.x,p.z,.31);
  if(f.top&&target&&target!==h&&near(target.roof+.64,p.y))tally.crossings++;
  else check(p.ground&&p.y<y-1,h.title,'fall',n,p.y);
  tally.leaps++
 }
}
console.log(tally,'errors',errors.length,errors.slice(0,6));
assert.equal(errors.length,0);
assert.ok(tally.leaps>=80);
