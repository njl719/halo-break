import assert from 'node:assert/strict';
import {walkable,wallRange,spawnSpot,SHIELD_MS} from '../shared/combat.mjs';
import {simulate} from '../shared/ai.mjs';

const spans=[];
for(let mapId=0;mapId<5;mapId++)for(let turn=1;turn<=(mapId===4?4:1);turn++)for(const mode of ['ffa','team']){
 const lineup=()=>Array.from({length:6},(_,i)=>({pid:'p'+i,team:i%2,deaths:0,hp:100,bot:i+1,
   bullet:0,pose:null,brain:null,born:10000,shield:10000+SHIELD_MS}));
 const seats=lineup();
 for(const p of seats){
   p.pose=spawnSpot(seats,p,mode,mapId,turn);
   assert(walkable([...p.pose.slice(0,3),0],.34,mapId));
 }
 let pairs=0;
 for(const a of seats)for(const b of seats){
   if(b.pid<=a.pid||mode==='team'&&a.team===b.team)continue;
   const dx=b.pose[0]-a.pose[0],dz=b.pose[2]-a.pose[2],d=Math.hypot(dx,dz);
   assert(d>5,'Close spawn');
   assert(wallRange(a.pose,[dx/d,0,dz/d],mapId)<d,'Exposed spawn '+mapId+' '+mode+' '+a.pid+' '+b.pid);
   pairs++;
 }
 const times=[];
 for(let seed=0;seed<20;seed++){
  const room={began:10000,botTick:0,difficulty:1,mapId,mode,turn},team=lineup();
  let v=220001+seed;
  const random=()=>((v=Math.imul(v,1664525)+1013904223>>>0)/4294967296);
  for(let t=9900;t<30000;t+=120){
   const rows=simulate(room,team,t,random);
   room.botTick=t;
   if(rows.some(r=>r.attack)){times.push(t-room.began);break}
   for(const r of rows){
    const p=team.find(m=>m.pid===r.pid);
    p.pose=JSON.stringify(r.pose);p.brain=JSON.stringify(r.brain)
   }
  }
 }
 assert.equal(times.length,20);
 times.sort((a,b)=>a-b);spans.push(...times);
 console.log(mapId,mode,turn,'occluded pairs',pairs,'first shot ms [min,median,max]',times[0],(times[9]+times[10])/2,times[19]);
}
spans.sort((a,b)=>a-b);
console.log('trials',spans.length,'p50',(spans[spans.length/2-1]+spans[spans.length/2])/2,'p95',spans[Math.ceil(spans.length*.95)-1]);
