import {strict as assert} from 'node:assert';
import {walkable,validPose,avatarHit,wallRange,gunspec} from '../shared/combat.mjs';
import {simulate} from '../shared/ai.mjs';
import {pickupSpots,pools,durations,recipe,readRecipe,describeDrop,validRule,DROP_REACH} from '../shared/variants.mjs';

let count=0;
for(let mapId=0;mapId<5;mapId++){
 for(let [x,z] of pickupSpots[mapId])assert(walkable([x,2.72,z],DROP_REACH+.01,mapId));
 for(const mode of ['team','ffa'])for(let pool=0;pool<pools.length;pool++)for(const target of [0,2,3,4,5,6])for(let difficulty=0;difficulty<3;difficulty++)for(let supply of [0,1])for(const seconds of durations)for(let curve of [0,1]){
  const game={mode,mapId,pool,target,difficulty,supply,seconds,curve};
  assert(validRule(game));assert.deepEqual(readRecipe(recipe(game)),game);count++
 }
}
for(const f of ['','XF0112200','AT0x01120','AF0121201','AT5010211','AT4014211','AT1010211/','AT0020999',9,null])assert.equal(readRecipe(f),null);
console.log('Round-tripped variants',count);
let reset=12;
for(const pool of [1,2,3]){
 let shots=0,contacts=0,first=60000;const observed=new Set();
 for(let mapId=0;mapId<5;mapId++)for(let difficulty=0;difficulty<3;difficulty++){
  const r={mode:'team',pool,turn:1,began:1,ends:60001,botTick:0,mapId,difficulty,supply:1,wave:-1};
  const members=Array.from({length:6},(_,j)=>({pid:'seat'+j,bot:j+1,team:+(j>=3),hp:j%2?100:39,shield:0,brain:null,born:1,pose:null,bullet:0,deaths:0}));
  let hit=0;
  for(let now=1;now<60000;now+=164){
   const moves=simulate(r,members,now,()=>((reset=Math.imul(reset,1664525)+1013904223>>>0)/4294967296));
   r.botTick=now;
   for(let item of moves){
    const m=members.find(m=>m.pid===item.pid);
    assert(validPose(item.pose,mapId)&&walkable(item.pose,.29,mapId));assert(pools[pool].includes(item.pose[5]));
    if(item.attack)shots++;
    m.pose=JSON.stringify(item.pose);m.brain=JSON.stringify(item.brain);
    const crate=describeDrop(r,now);
    if(crate?.live&&m.hp<100&&Math.hypot(crate.x-item.pose[0],crate.z-item.pose[2])<DROP_REACH){m.hp=Math.min(100,m.hp+35);r.wave=crate.wave}
    if(item.shot){
     const {g,o,hits}=item.shot;observed.add(g);
     assert(hits.length>=1&&hits.length<=(g===2?10:1));
     for(const h of hits){
      const {distance}=avatarHit(o,h.dir,h.p,h.p[3]);
      const q=members.find(p=>p.pid===h.uid);
      assert(q.team!==m.team);assert(Math.abs(Math.hypot(...h.dir)-1)<.001);
      assert(distance<wallRange(o,h.dir,mapId));if(g>=4)assert(distance<=gunspec[g].reach);
     }
     hit++;first=Math.min(first,now)
    }
   }
  }
  assert(hit>0,'no hit '+JSON.stringify(r));contacts+=hit
 }
 assert.deepEqual([...observed].sort(),pools[pool]);
 console.log('Kit',pool,'attacks',shots,'valid hits',contacts,'first contact',first)
}
