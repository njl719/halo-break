import assert from 'node:assert/strict';
import {NET_RADIUS} from '../shared/skyway.mjs';
import {simulate,navigation} from '../shared/ai.mjs';
import {gunspec,walkable,validPose,wallRange,avatarHit,damageAt,LIFE_MS,SHIELD_MS} from '../shared/combat.mjs';

function training(seed,mapId,mode,difficulty){
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const board={mapId,mode,difficulty,botTick:0,began:10000};
 const team=Array.from({length:6},(_,i)=>({pid:'seat'+i,team:+(i>2),bot:i+1,pose:null,brain:null,hp:100,deaths:0,
  shield:10000+SHIELD_MS,bullet:0,born:10000,shots:0,length:0,stuck:0}));
 let shots=0,hits=0,loss=0,maxStill=0;
 for(let now=9900;now<130000;now+=165){
  const updates=simulate(board,team,now,rnd);
  board.botTick=now;
  for(const u of updates){
   const m=team.find(m=>m.pid===u.pid);
   if(!m.hp){assert(m.born<=now);m.hp=100;m.pose=null}
   if(!validPose(u.pose,mapId)||!walkable(u.pose,NET_RADIUS,mapId))assert.fail(JSON.stringify([mapId,u.pose]));
   if(m.pose){
    const p=JSON.parse(m.pose),d=Math.hypot(p[0]-u.pose[0],p[2]-u.pose[2]);
    m.length+=d;assert(d<1.65);m.stuck=d>.045?0:m.stuck+1;maxStill=Math.max(m.stuck,maxStill)
   }
   m.pose=JSON.stringify(u.pose);m.brain=JSON.stringify(u.brain);
   if(u.attack){
    assert(!m.lastShot||now-m.lastShot>=gunspec[u.pose[5]].interval);
    shots++;m.shots++;m.shield=0;m.lastShot=now
   }
  }
  for(const u of updates){
   if(!u.shot)continue;
   const {g,hits:contacts,o}=u.shot;
   const m=team.find(m=>m.pid===u.pid);
   const h=contacts[0],t=team.find(m=>m.pid===h.uid);
   assert(!(mode==='team'&&t.team===m.team));assert(u.attack);assert(m.pid!==t.pid);
   const {distance,zone}=avatarHit(o,h.dir,h.p,h.p[3]);
   assert(distance<wallRange(o,h.dir,mapId));assert(Math.abs(Math.hypot(...h.dir)-1)<.001);
   if(!t.hp||!m.hp||t.shield>now)continue;
   m.bullet=u.pose[10];hits++;
   t.hp-=damageAt(g,zone,distance);
   if(t.hp<=0){
    t.hp=0;t.deaths++;t.born=now+LIFE_MS;t.shield=t.born+SHIELD_MS;loss++
   }
  }
 }
 const minRun=Math.round(Math.min(...team.map(m=>m.length)));
 assert(minRun>12);assert(team.every(m=>m.shots>0));return {shots,hits,loss,minRun,maxStill}
}
for(let id=0;id<5;id++){
 const {n,steps}=navigation(id);
 if(id===4)assert(n>44000);else assert(steps.every(x=>x>=0));console.log('reachable',id,n);
}
const total=[];
for(let d=0;d<3;d++){
 let sum={shots:0,hits:0,kills:0,rounds:0,path:1e4,maxStill:0};
 for(const mode of ['team','ffa'])for(let id=0;id<5;id++)for(let i=0;i<3;i++){
  const r=training(91+i,id,mode,d);
  sum.shots+=r.shots;sum.hits+=r.hits;sum.kills+=r.loss;sum.rounds++;sum.path=Math.min(sum.path,r.minRun);sum.maxStill=Math.max(sum.maxStill,r.maxStill);
 }
 total.push(sum);console.log('difficulty',d,sum,'accuracy',Math.round(sum.hits*100/sum.shots)+'%')
}
assert(total[1].kills>total[0].kills&&total[2].kills>total[1].kills)
