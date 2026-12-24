import {laps,reached} from '../shared/laps.mjs';
import assert from 'node:assert/strict';
// Seeded walk, jump, and collision tests followed by 15 complete course runs.
import {advanceBody,lakeBody,GRAVITY,MID,supportAt,NET_RADIUS} from '../shared/skyway.mjs';
import {spawnSpot,walkable,validPose} from '../shared/combat.mjs';
import {sizes} from '../shared/wings.mjs';
let seed=772153244;
const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
for(let map=0;map<5;map++){
 let [w,d]=sizes[map],f=0,invalid=0,tele=0,yerror=0,tries=0,landings=0;
 for(let n=0;n<110;n++){
  let x=(w-.6)*(rng()*2-1),z=MID+(d-.6)*(rng()*2-1),y=supportAt(x,z,map===4?28:7,.311,map);
  let q=lakeBody(x,z,y,map),t=0,dx,dz,duck=0,delta=0,h=n%2?1/60:1/120;
  for(let i=0;i<1280;i++){
   if(!t){let a=rng()*Math.PI*2,v=(rng()<.125?13.7:3+rng()*6)*h;dx=v*Math.cos(a);dz=v*Math.sin(a);delta=Math.sign(rng()-.5)*.12;t=6+Math.floor(rng()*60)}
   t--;duck=Math.max(0,Math.min(1,duck+delta));let prev={...q};
   const j=rng()<.037;
   advanceBody(q,dx,dz,h,duck,j);
   landings+=!!q.landed;
   const p=[q.x,q.y+1.72-duck*.59,q.z,0,0,0,duck,0,0,0,0,0,0,q.air,0].map(v=>Math.round(v*1000)/1000);
   if(Math.hypot(q.x-prev.x,q.z-prev.z)>Math.hypot(dx,dz)+.003&&!prev.flight){
    if(tele++<1) console.log('teleport',map,prev.x,prev.z,prev.y,prev.vy,dx,dz,q.x,q.z,q.y,duck)
   }
   if(!walkable(p,NET_RADIUS,map)){if(invalid++<1)console.log('collision',map,'"prev"',prev.x,prev.z,prev.y,prev.vy,'"current"',q.x,q.z,q.y,duck)}
   if(!validPose(p,map))tries++;
   // Fall speed is unbounded by tread height. Count discontinuities
   // against the larger of a legal step and a ballistic displacement.
   const ylimit=Math.max(map===4?.516:.31,Math.abs(prev.vy)*h+.5*GRAVITY*h*h+.002);
   if(Math.abs(q.y-prev.y)>ylimit)yerror++;
   f++;
  }
 }
 console.log({map,invalid,tele,yerror,tries,landings,f});
 if(tele+invalid+yerror+tries)process.exitCode=1;
}

for(let [index,{start,gates}] of laps.entries()){

 for (const [x,z,y] of [start,...gates])assert(walkable([x,(y||1)+1.72,z+MID,0],.31,index),'unreachable '+[index,x,z,y]);
 for(let speed of [5.25,5.61,8.34]){
  const q=lakeBody(start[0],start[1]+MID,1,index);
  let progress=0,clock=0,jumps=0;
  for(let [x,z,y] of gates){
   const step=1/120;
   let n=0;const limit=index===4?1200:471;
   for(;n<limit;n++){
    const dx=x-q.x,dz=z+MID-q.z,dist=Math.hypot(dx,dz)||.00001;
    const go=step*speed/dist;
    advanceBody(q,dx*go,dz*go,step,0,index===2&&progress<4&&q.ground&&y>q.y+.5&&dist<2.41);
    jumps+=q.jumped;
    clock+=step;
    const g=gates[progress];
    if(g&&reached(g,q.x,q.z-MID,q.y)){progress++}
    if(dist<=.15&&q.y>y-.46&&q.y<y+1.35)break;
   }
   if(n>=limit){console.log('obstruction',index,speed,progress, [x,z,y],q.x,q.z-MID,q.y);break}
  }
  assert.equal(progress,gates.length);
  console.log(index,speed,progress,clock.toFixed(2),jumps)
 }
}
