// Server simulation. The navigation cache contains immutable geometry, never room state.
import {gunspec, spawnSpot, avatarHit, wallRange} from './combat.mjs';

import {difficultyAt,describeDrop,pools} from './variants.mjs';
export const BRAIN_INTERVAL=120;
export const temperaments=[
 {lag:830,turn:2.65,run:2.56,drift:.56,scatter:.081,beat:402,burst:2,rest:760,focus:.04,strafe:.45},
 {lag:485,turn:4.45,run:3.27,drift:.32,scatter:.041,beat:238,burst:4,rest:485,focus:.11,strafe:1.57},
 {lag:270,turn:6.24,run:3.91,drift:.16,scatter:.021,beat:148,burst:5,rest:332,focus:.23,strafe:2.33}
];
const limit=(x,a,b)=>Math.max(a,Math.min(b,x));
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const xz=p=>[p[0],p[2]];
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
const approach=(a,b,d)=>a+limit(b-a,-d,d);
const rounded=n=>Math.round(n*1000)/1000;

import {SCHOOL,floorKind,activeDistrict} from './campus.mjs';
import {indoorPatrol,flightTarget} from './house-nav.mjs';
import {navigation,corridor,steer,botLocation,strideBot} from './routes.mjs';
export {navigation,corridor};
const levelHeight=point=>point[2]||1;
function route(brain,m,here,id,now,rng,others,room){
 if(id===SCHOOL){
  if(brain.goal){const step=flightTarget(here,brain.goal);if(step)return step}
  if(!brain.goal||dist(here,brain.goal)<1.18&&Math.abs(levelHeight(here)-levelHeight(brain.goal))<.62||now>=brain.until||brain.stuck>3){
   brain.goal=indoorPatrol(m,others,room,here,brain,now,rng);brain.until=now+(room.venue?15900:7400);brain.stuck=0
  }
  return steer(here,brain.goal,id)
 }
 const net=navigation(id);
 const pts=m.bot%3!==0&&levelHeight(here)<1.12&&rng()<.57?net.highPoints:net.pts;
 if(!brain.goal||dist(here,brain.goal)<.82&&Math.abs(levelHeight(here)-levelHeight(brain.goal))<.79||now>=brain.until||brain.stuck>4){
  let best=-1;
  for(let k=0;k<10;k++){
   const p=pts[Math.floor(rng()*pts.length)],s=dist(p,here);
   const factor=m.team===0?-1:1;
   const forward=limit((p[1]-here[1])*factor,-5,5)*.34;
   const score=Math.min(13,s)+rng()*4+forward-Math.abs(p[1]+12.7)*.19;
   if(score>best){brain.goal=p;best=score}
  }
  brain.until=now+11500;brain.stuck=0
 }
 return steer(here,brain.goal,id)
}
function sight(m,others,room,now,b){
 const p=m.pose;
 let best=Infinity,target=null,noise=null;
 for(const q of others){
  if(!q.pose||!q.hp||q.pid===m.pid||(room.mode==='team'&&q.team===m.team))continue;
  const v=q.pose,dx=v[0]-p[0],dz=v[2]-p[2],d=Math.hypot(dx,dz)||.001;
  if(room.mapId===SCHOOL&&d>55)continue;
  const facing=(-Math.sin(p[3])*dx-Math.cos(p[3])*dz)/d;
  const heard=(q.lastShot>now-910&&d<17)||(q.pid===m.source&&m.wound>now-1050)||(v[9]>.6&&d<6);
  if(heard)noise=botLocation(v);
  if(facing<.17&&d>2.15&&!heard&&q.pid!==b.focus)continue;
  let clear=false;
  for(const height of [-.36,-.06]){
   const dy=v[1]+height-p[1],len=Math.hypot(d,dy);
   if(wallRange(p,[dx/len,dy/len,dz/len],room.mapId)>len){clear=true;break}
  }
  if(!clear)continue;
  const score=Math.hypot(d,p[1]-v[1])-(q.pid===b.focus?3.8:0)+(q.shield>now?12:0)-facing;
  if(score<best){best=score;target=q}
 }
 return {target,noise}
}
function aimAt(p,q,level,rng,id){
 const d=Math.hypot(q[0]-p[0],q[2]-p[2]);
 const sigma=level.drift+level.scatter*d;
 const torso=[q[0]-p[0],q[1]-.48-p[1],q[2]-p[2]];
 const head=rng()<level.focus||wallRange(p,torso,id)<1;
 const y=q[1]-(head?.03:.48);
 const yaw=Math.atan2(p[0]-q[0],p[2]-q[2]);
 const spread=sigma*Math.sqrt(rng()),dir=rng()*Math.PI*2;
 const offset=spread*Math.cos(dir);
 const ray=[q[0]-p[0]+Math.cos(yaw)*offset,y-p[1]+spread*Math.sin(dir),q[2]-p[2]-Math.sin(yaw)*offset];
 const len=Math.hypot(...ray)||1;
 return ray.map(x=>x/len)
}
const reloadMS=[1760,1450,1850,2160];
function attempt(m,others,room,target,brain,now,level,rng){
 const p=m.pose,g=p[5],dir=aimAt(p,target.pose,level,rng,room.mapId);
 if(g>=4&&Math.hypot(p[0]-target.pose[0],p[1]-target.pose[1],p[2]-target.pose[2])>gunspec[g].reach+.165)return null;
 let hit=null,range=wallRange(p,dir,room.mapId);
 for(const e of others){
  if(!e.hp||e.pid===m.pid||!e.pose)continue;
  const h=avatarHit(p,dir,e.pose,e.pose[6]);
  if(h.distance<range){hit=e;range=h.distance}
 }
 if(hit&&room.mode==='team'&&hit.team===m.team)return null;
 p[10]++;
 brain.rounds--;brain.burst++;
 brain.fire=now+Math.round(Math.max(gunspec[g].interval,level.beat*(.92+rng()*.16)));
 if(brain.burst>=level.burst){brain.fire+=level.rest;brain.burst=0}
 if(g>=4){
  brain.rounds=1;
  brain.fire+=Math.floor(level.lag*.355)
 }else if(!brain.rounds){
  brain.reload=now+reloadMS[g];
  brain.fire=brain.reload;brain.rounds=gunspec[g].cap;brain.burst=0
 }
 if(!hit||hit.shield>now||(g>=4&&range>gunspec[g].reach))return null;
 const impacts=[{uid:hit.pid,version:hit.deaths,p:[...hit.pose.slice(0,3),hit.pose[6]],dir}];
 // Resolve the ten pellet rays against the same snapshot. A friendly player
 // blocks a pellet even when that pellet deals no damage.
 if(g===2){
  for(let j=1;j<10;j++){
   const angle=rng()*Math.PI*2,spread=.089*Math.sqrt(rng());
   const ray=[dir[0]+spread*Math.cos(angle)*Math.cos(p[3]),dir[1]+spread*Math.sin(angle),dir[2]-spread*Math.cos(angle)*Math.sin(p[3])];
   const len=Math.hypot(...ray);for(let k=0;k<3;k++)ray[k]/=len;
   let t=null,d=wallRange(p,ray,room.mapId);
   for(const q of others){
    if(q===m||q.pid===m.pid||!q.hp||!q.pose)continue;
    const h=avatarHit(p,ray,q.pose,q.pose[6]);
    if(h.distance<d){t=q;d=h.distance}
   }
   if(t&&t.shield<=now&&(room.mode!=='team'||m.team!==t.team))impacts.push({uid:t.pid,version:t.deaths,p:[...t.pose.slice(0,3),t.pose[6]],dir:ray})
  }
 }
 return {g,n:p[10],o:p.slice(0,3),at:now,hits:impacts}
}
function update(m,others,room,level,now,dt,rng){
 const p=m.pose,b=m.brain,here=botLocation(p),id=room.mapId;
 const {target,noise}=sight(m,others,room,now,b);
 let look=null,goal=null,vx=0,vz=0,pitch=0;
 const loading=b.reload>now,edge=p[5]>=4;
 const drop=describeDrop(room,now);
 const heal=m.hp<70&&drop&&dist([drop.x,drop.z],here)<6.3&&(!target||m.hp<34&&dist([drop.x,drop.z],here)<3.3);
 if(target){
  const q=target.pose;
  if(b.focus!==target.pid){
   b.wait=now+Math.floor(level.lag*(.8+rng()*.44));
   b.focus=target.pid;b.burst=0
  }
  b.memory=now+1750;b.goal=botLocation(q);b.until=now+2450;
  look=b.goal;
  const dx=q[0]-p[0],dz=q[2]-p[2],d=Math.hypot(dx,dz)||.01;
  pitch=Math.atan2(q[1]-.35-p[1],d);
  if(!b.change||b.change<=now||b.stuck>1){
   b.side=b.side?-b.side:(rng()>.5?-1:1);
   b.change=now+620+Math.floor(rng()*720)
  }
  const ideal=[10,7,4.6,14][p[5]],near=[3.8,3.8,2.6,7][p[5]];
  const approach=edge?(Math.hypot(d,p[1]-q[1])>1.51?level.run*1.28:0):d>ideal?level.run*.72:(d<near||loading?-level.run*.61:0);
  if((approach>0||edge&&Math.abs(p[1]-q[1])>1.32)&&!corridor(here,look,id))goal=steer(here,look,id);
  else{
   const sideStep=b.side*level.strafe*(edge?.24:1);
   vx=(dx*approach+dz*sideStep)/d;
   vz=(dz*approach-dx*sideStep)/d
  }
 }else{
  if(now>b.memory)b.focus=null;
  if(noise){b.goal=noise;b.until=now+2100}
  goal=route(b,m,here,id,now,rng,others,room);look=goal;
 }
 if(heal){
  goal=steer(here,[drop.x,drop.z],id);if(!target)look=goal
 }
 if(id===SCHOOL&&b.goal)goal=flightTarget(here,b.goal)||goal;
 if(goal){
  const d=dist(goal,here)||.01,s=Math.min(level.run,d/dt)/d;
  vx=(goal[0]-here[0])*s;vz=(goal[1]-here[1])*s
 }
 const delta=angle(Math.atan2(here[0]-look[0],here[1]-look[1])-p[3]);
 const rate=level.turn*dt;
 p[3]=angle(p[3]+limit(delta,-rate,rate));p[4]=limit(approach(p[4],pitch,dt*3),-1.52,1.52);
 p[7]=approach(p[7],target&&!loading&&!edge?1:0,dt*5);
 p[8]=loading?limit(1-(b.reload-now)/reloadMS[p[5]],.02,.99):0;
 if(id===SCHOOL&&p[1]<2.82&&floorKind(p[0],p[2])===1){vx*=.77;vz*=.77}
 strideBot(m,vx,vz,dt,id,others);
 b.stuck=p[9]<.08?b.stuck+1:0;
 const facing=angle(Math.atan2(p[0]-look[0],p[2]-look[1])-p[3]);
 const canShoot=target&&Math.abs(facing)<.21&&Math.abs(p[4]-pitch)<.18&&!loading&&b.wait<=now&&b.fire<=now&&target.shield<=now;
 const shot=canShoot?attempt(m,others,room,target,b,now,level,rng):null;
 m.pose=p.map(rounded);
 return shot
}
export function simulate(room,rows,now,rng=Math.random){
 const level=temperaments[difficultyAt(room,rows)],dt=limit((now-Math.max(room.began,room.botTick))/1000,.018,.285);
 const all=rows.map(s=>({...s,pose:s.pose?JSON.parse(s.pose):null,brain:s.brain?JSON.parse(s.brain):null}));
 const bots=all.filter(m=>m.bot&&(m.hp||m.born<=now));
 for(const m of bots){
  if(!m.pose||!m.hp||!m.brain){
   const [x,y,z,a]=spawnSpot(all,m,room.mode,room.mapId,activeDistrict(room,now),room.venue);
   const choices=pools[room.pool||0];
   const g=room.pool?choices[m.bot%2]:[0,1,0,1,0,1][m.bot-1];
   m.pose=[x,y,z,a,g?-.018:0,g,0,0,0,0,m.bullet||0,0,0,0,0];
   m.hp=100;m.brain={burst:0,wait:0,stuck:0,rounds:gunspec[g].cap,fire:Math.max(m.born,room.began),reload:0,memory:0}
  }
 }
 return bots.map(m=>{
  const before=m.pose[10];
  const shot=now<room.began?null:update(m,all,room,level,now,dt,rng);
  return {pid:m.pid,link:m.link,life:m.deaths,pose:m.pose,brain:m.brain,attack:before!==m.pose[10],shot}
 })
}
