import assert from 'node:assert/strict';
import {buildings,inWorld,inHouse,levelY,featured,buildingAt,indoorVenues} from '../shared/interiors.mjs';
import {strideBot,botLocation,steer} from '../shared/routes.mjs';
import {spawnSpot,walkable,validPose} from '../shared/combat.mjs';
import {recipe,readRecipe,validRule,pickupFor} from '../shared/variants.mjs';
import {simulate} from '../shared/ai.mjs';
const failures=[],short=x=>+x.toFixed(2);
function travel(h,start,goal,dt){
 const m={pose:[start[0],start[2]+1.72,start[1],0,0,0,0,0,0,0,0,0,0,0,0],brain:{}};
 const trace=[];
 for(let i=0;i<810;i++){
  const a=botLocation(m.pose),b=steer(a,goal,4);
  const p=inHouse(h,...a),q=inHouse(h,...b);
  if(Math.hypot(a[0]-goal[0],a[1]-goal[1],a[2]-goal[2])<.54)return i;
  if(i>804)trace.push([...p,a[2],...q].map(short));
  const d=Math.hypot(a[0]-b[0],a[1]-b[1])||.01,f=Math.min(3.69,d/dt)/d;
  strideBot(m,(b[0]-a[0])*f,(b[1]-a[1])*f,dt,4,[]);
  if(!walkable(m.pose,.302,4))throw Error(h.title+' invalid pose '+JSON.stringify([i,m.pose,b]))
 }
 failures.push([h.id,start[2],goal[2],trace]);return -1
}
const spans=[];
for(const h of buildings){
 const start=inWorld(h,0,h.lane,1),top=inWorld(h,.02,h.lane,levelY(h.count));
 for(const dt of [.12,.285]){
  spans.push(travel(h,start,top,dt));spans.push(travel(h,top,start,dt))
 }
}
console.log('Routes',spans.length,'incomplete',failures.length,'worst',Math.max(...spans));
if(failures.length)console.log(JSON.stringify(failures.slice(0,2)));
assert.equal(failures.length,0);
for(const h of featured){
 const entry=inWorld(h,0,h.Z+3),inside=inWorld(h,0,h.lane,levelY(1));
 travel(h,entry,inside,.12);travel(h,inside,entry,.12)
}
if(failures.length)console.log(JSON.stringify(failures.slice(0,3)));
assert.equal(failures.length,0);
let seed=48193;
for(let venue=1;venue<=indoorVenues.length;venue++)for(const mode of ['ffa','team']){
 const rules={target:6,mapId:4,venue,difficulty:1,curve:0,mode,pool:0,supply:1,seconds:120};
 assert.deepEqual(readRecipe(recipe(rules)),rules);
 assert(!validRule({...rules,mapId:0}));assert(!validRule({...rules,venue:33}));
 const room={...rules,began:1,turn:1,ends:120001,wave:-1,botTick:0};
 const group=Array.from({length:6},(_,i)=>({pid:'b'+i,bot:i+1,team:+(i>2),hp:100,shield:0,brain:null,born:1,pose:null,bullet:0,deaths:0}));
 for(const member of group){
  const at=spawnSpot(group,member,mode,4,1,venue);
  assert(walkable(at.slice(0,3),.339,4));assert.equal(buildingAt(at[0],at[2]),indoorVenues[venue-1]);
  for(const other of group)if(other.pose)assert(Math.hypot(...other.pose.slice(0,3).map((v,i)=>v-at[i]))>1.22);
  member.pose=at
 }
 for(let j=0;j<3;j++){
  const [x,z]=pickupFor(4,1,j,0,120,venue);assert(walkable([x,2.72,z,0],.32,4))
 }
 if(venue>3)continue;
 for(const m of group)m.pose=null;
 let hits=0,shots=0,first=Infinity,levels=new Set(),changes=new Set();
 let cpu=0;
 for(let t=1;t<=42000;t+=145){
  const at=performance.now();
  const moves=simulate(room,group,t,()=>((seed=(Math.imul(seed,1103515245)+12345)>>>0)/4294967296));
  cpu+=performance.now()-at;
  room.botTick=t;
  for(const p of moves){
   const member=group.find(m=>m.pid===p.pid);
   assert(validPose(p.pose,4)&&walkable(p.pose,.299,4),JSON.stringify([t,venue,p.pid,p.pose]));
   if(!member.hp){member.hp=100;member.shield=t+1650}
   const level=Math.round((p.pose[1]-2.72)/3.57);
   member.start??=level;
   if(member.start!==level)changes.add(member.pid);
   levels.add(level);
   member.brain=JSON.stringify(p.brain);member.pose=JSON.stringify(p.pose);
   if(p.attack){shots++;first=Math.min(first,t)}
   if(p.shot)hits++
  }
  for(const p of moves)for(const hit of p.shot?.hits||[]){
   const who=group.find(m=>m.pid===hit.uid);
   if(who.hp>0&&who.shield<=t){
    who.hp=Math.max(0,who.hp-29);
    if(!who.hp){who.born=t+2550;who.deaths++}
   }
  }
 }
 console.log(venue,mode,levels.size,'levels',changes.size,'transitions',shots,'shots',hits,'hits',first,'ms',short(cpu/290),'ms per tick');
 assert(hits>0&&first<18500&&changes.size>=1)
}
