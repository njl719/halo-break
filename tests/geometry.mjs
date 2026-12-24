import assert from 'node:assert/strict';
import {SCHOOL,schoolRay,campusExtras,CENTER,schoolFloor} from '../shared/campus.mjs';
import {buildVolumes} from '../shared/volumes.mjs';
import {buildings,inWorld,planOf,treadMid,treadTop,treadBottom,TREADS,houseRay,houseFloor,LEVEL,SILL,OPEN} from '../shared/interiors.mjs';
import {lakeRange} from '../shared/skyway.mjs';
import {walkable} from '../shared/combat.mjs';
import {smoothPath} from '../client/smoothing.mjs';
import {volumes} from '../shared/school-data.mjs';
const close=(a,b,msg)=>assert.ok(Math.abs(a-b)<.000025,msg+' '+a+' versus '+b);
let surfaces=0,ceilings=0,openings=0,barriers=0,wallChecks=0;
const player=(x,y,z)=>[x,y+1.72,z,0,0,0,0,0,0,0,0,0,0,0,0];
for(const h of buildings){
 for(const f of planOf(h).floors){
  if(f.top)continue;
  for(const p of f.parts){
   if(p.key!=='stair')continue;
   for(let i=0;i<TREADS;i++){
    const [x,z]=inWorld(h,treadMid(p,i),p.z),y=treadTop(p,i);
    close(houseFloor(x,z,y+.032,.01,1),y,h.title+' support');
    close(houseRay([x,y+.49,z],[0,-1,0],.5),.49,h.title+' top');
    if(f.n){
     close(houseRay([x,treadBottom(p,i)-.119,z],[0,1,0],.15),.119,h.title+' underside');
     ceilings++
    }
    surfaces++
   }
  }
  for(const a of f.apertures){
   const y=f.y+(a.door?.04:SILL+.018),top=f.y+(a.door?2.8:OPEN-.018);
   for(const p of f.parts){
    if(!['awning','fin','balcony','rail'].includes(p.key)||p.b>=top||p.t<=y||a.axis||a.sign<0)continue;
    assert.ok(p.l>=a.at+a.width/2-.00001||p.r<=a.at-a.width/2+.00001,h.title+' blocked window')
   }
   openings++;
  }
  if(f.n===0){
   const [x,z]=inWorld(h,.4,h.lane);
   const a=player(x,1,z),b=player(x,1+LEVEL,z);
   assert.ok(walkable(a,.307,SCHOOL)&&walkable(b,.307,SCHOOL));
   assert.ok(!smoothPath(a,b,SCHOOL));barriers++
  }
 }
}
for(const r of volumes){
 const [x,q,w,d,base,H,a]=r,c=Math.cos(a*Math.PI/180),s=Math.sin(a*Math.PI/180);
 const body=buildVolumes([r],CENTER);
 for(const sign of [-1,1])for(const side of [-.49,0,.49]){
  const z=q+CENTER,u=w*.5+1,v=d*side;
  const ox=x+c*u*sign+s*v,oz=z-s*u*sign+c*v;
  close(body.trace([ox,1+base+H/2,oz],[-c*sign,0,s*sign],2),1,'oriented face');
  if(H>.06){
   close(body.floor(x,z,.01,1.05+base,1),1+base+H,'roof support');
   close(body.underside(x,z,.01,1+base,Infinity),1+base,'canopy');
  }
  wallChecks++
 }
}
const cover=campusExtras.find(b=>b[6]!=='boundary'&&b[4]>1.5&&b[5]<1.5);
assert.ok(cover);
const [cx,cz,,,ctop]=cover;
const point=[cx,ctop-.11,cz];
assert.equal(lakeRange(point,[0,1,0],SCHOOL),0);
assert.ok(lakeRange(point,[0,1,0],SCHOOL,true)>.1);
assert.ok(schoolRay([33,2.72,CENTER+516],[0,1,0],50)<8);
assert.equal(schoolFloor(33,CENTER+516,1.4,.31),1);
console.log({surfaces,ceilings,openings,barriers,wallChecks,volumes:volumes.length});
