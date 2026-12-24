import {SCHOOL,schoolFocus} from './campus.mjs';
import {indoorVenues,inWorld,levelY} from './interiors.mjs';
// Shared world-space combat math. One unit is one metre.
import {MID,courses,supportAt,lakeClear,lakeRange,lakePoint} from './skyway.mjs';
export const LIMIT = 6, LIFE_MS = 2550, SHIELD_MS = 1650, ROUND_MS = 120000, PRESENCE = 16000;
export const gunspec = [
 {interval:105, power:29, reach:25, head:1.78, cap:24},
 {interval:65, power:19, reach:13, head:1.6, cap:32},
 {interval:640, power:13, reach:7, head:1.24, cap:8},
 {interval:900, power:85, reach:90, head:2, cap:5},
 {interval:485, power:62, reach:2.18, head:1.35, cap:1},
 {interval:705, power:79, reach:2.72, head:1.3, cap:1}
];
export {blocks} from './wings.mjs';
export const layouts=courses;
export const mapNames=['云巅庭院','霓虹船坞','赤金沙海','鹤鸣湖畔','鹤鸣风光'];
export const difficultyNames=['新手','标准','高手'];
export function validPoint(p,mapId=0){
 return Array.isArray(p)&&p.length>=3&&p.slice(0,3).every(Number.isFinite)&&lakePoint(p,mapId);
}
export function validPose(p,mapId=0){
 return validPoint(p,mapId)&&p.length===15&&p.every(Number.isFinite)&&Math.abs(p[3])<=1e4&&Math.abs(p[4])<=1.55&&Number.isInteger(p[5])&&p[5]>=0&&p[5]<gunspec.length&&p.slice(6,10).every(n=>n>=0&&n<=1.12)&&p[10]>=0&&p[10]<=5000&&Math.abs(p[11])<=9&&Math.abs(p[12])<=9&&p[13]>=0&&p[13]<=1.1&&p[14]>=0&&p[14]<=1.1;
}
export function walkable(p,r=.28,mapId=0){
 if(!validPoint(p,mapId))return false;
 return lakeClear(p,r,mapId)
}
function box(origin,v,lo,hi){
 let a=0,b=100;
 for(let j=0;j<3;j++){
  if(Math.abs(v[j])<1e-7){if(origin[j]<lo[j]||origin[j]>hi[j])return Infinity;continue}
  let p=(lo[j]-origin[j])/v[j],q=(hi[j]-origin[j])/v[j];
  a=Math.max(a,Math.min(p,q));b=Math.min(b,Math.max(p,q));
  if(a>b)return Infinity
 }
 return a
}
export function wallRange(o,d,mapId=0,explore=false,limit=1800){
 return lakeRange(o,d,mapId,explore,limit)
}
function ball(o,d,x,y,z,r){
 x-=o[0];y-=o[1];z-=o[2];
 const t=x*d[0]+y*d[1]+z*d[2],offset=r*r-x*x-y*y-z*z+t*t;
 if(t<0||offset<0)return Infinity;
 return Math.max(0,t-Math.sqrt(offset))
}
export function avatarHit(o,d,target,crouch=0){
 const [x,y,z]=target;
 const head=ball(o,d,x,y-.025,z,.334);
 const bottom=y-1.72+.59*crouch;
 const torso=Math.min(ball(o,d,x,y-.48,z,.35),box(o,d,[x-.287,bottom+.53,z-.224],[x+.287,y-.37,z+.224]));
 const boots=box(o,d,[x-.247,bottom,z-.19],[x+.247,bottom+.63,z+.195]);
 let distance=Math.min(head,torso,boots);
 return {distance,zone:head===distance?2:torso===distance?1:0}
}
export function damageAt(weapon,zone,range){
 if(weapon>=4&&range>gunspec[weapon].reach)return 0;
 const w=gunspec[weapon],falloff=Math.max(weapon===2?.18:.52,Math.min(1,w.reach/Math.max(.01,range)));
 return Math.round(w.power*falloff*(zone===2?w.head:zone===1?1:.76))
}
// Start pairs face midfield from cover. The first two seats in a duel
// occupy the inner routes. Additional entries provide respawn choices.
const startingLanes=[
 [[-8.5,16],[-2.5,14],[9,15.5],[4,15]],
 [[-9.5,17.5],[1,14.5],[7,15],[-2.5,16]],
 [[-9.5,16.5],[-.5,13.5],[7,14],[-2.5,15.5]],
 [[-9.5,20.5],[0,17.5],[12.5,15.5],[-2.5,19]]
];
const startingPairs=[
 null,
 [[3,4.3],[-5,16],[10.6,14.82],[-10.1,18]],
 [[6.5,2.3],[-4.5,15.5],[11.5,14],[-9.5,16.5]],
 [[-5,7.3],[-4.5,19.5],[13,9.5],[-9.5,20.5]]
];
const homeFields=startingLanes.map(half=>[1,-1].map(s=>[1,0,2,3].map(i=>[s*half[i][0],MID+s*half[i][1]])));
const freeFields=startingPairs.map(list=>list?.flatMap(([x,z])=>[[x,MID+z],[-x,MID-z]])||
 [[-1,-22.5],[-5.5,-6],[3.5,-10.5],[3.5,-16.5],[-4,-27],[-6.25,-14.25],[-3.25,-10.5],[5.75,-24],[-9,3.3],[9,-28.7]]);
function schoolStarts(team,x,q){
 const sets=[[12.5,3],[12.5,-3.5],[11.5,6.5],[11.5,-6.5]];
 const any=[[12,4.5],[8,-2],[11,-6.5],[13.6,-.5]];
 const point=([a,b],s)=>[x+s*a,q+s*b+MID];
 return team==null?any.flatMap(p=>[point(p,1),point(p,-1)]):sets.map(p=>point(p,team?-1:1))
}
// Face the first open route instead of starting with a wall in the reticle.
// Prefer midfield when the player can already advance a few metres.
function indoorStarts(h,team){
 const {X,Z,lane}=h;
 const points=[];
 const signs=team==null?[-1,1]:[team===1?-1:1];
 // The two outer stair landings are separated by a full run and its
 // support wall. Rotate levels during respawns without overlapping actors.
 for(const [a,b,n] of [[X-1.05,-Z+1.23,0],[X-1.05,-Z+1.23,1],[X-1.06,-Z+1.24,2],[1.02,Z-1.17,0],[X-1.26,lane,1],[1.01,Z-1.42,2],[X-1.08,-Z+1.25,3]]){
  for(const side of signs)points.push(inWorld(h,side*a,b,levelY(n)))
 }
 return points
}
function approachLane(x,z,aim,id,base){
 let best=aim,score=-Infinity;
 for(let j=0;j<35;j++){
  const dev=(j%2?1:-1)*Math.ceil(j/2)*Math.PI/32;
  const a=aim+dev,s=Math.sin(a),c=Math.cos(a);
  let y=base,d=0;
  for(let i=1;i<=20;i++){
   const u=x-s*i*.32,v=z-c*i*.32;
   const h=supportAt(u,v,y+.21,.348,id);
   if(h-y>.215||!walkable([u,h+1.72,v,0],.34,id))break;
   d+=.32;y=h
  }
  const rating=d-Math.abs(dev)*1.82;
  if(rating>score){score=rating;best=a}
  if((j===0&&d>=4.8)||score>=6.4-Math.abs(dev)*1.82-.001)break
 }
 return best
}
export function spawnSpot(people,me,mode,mapId=0,turn=1,venue=0){
 const teams=mode==='team';
 const house=mapId===SCHOOL&&indoorVenues[venue-1];
 const [cx,q]=house?[house.x,house.z-MID]:mapId===SCHOOL?schoolFocus(turn):[0,0];
 const points=house?indoorStarts(house,teams?me.team:null):mapId===SCHOOL?schoolStarts(teams?me.team:null,cx,q):teams?homeFields[mapId][me.team]:freeFields[mapId];
 const team=people.filter(p=>!teams||me.team===p.team);
 let best=-Infinity,choice=null,slot=Math.max(0,team.findIndex(p=>p.pid===me.pid));
 for(let i=0;i<points.length;i++){
  let [x,z,base=1]=points[i],near=60,seen=0,occupied=0;
  const eye=base+1.72;
  if(!walkable([x,eye,z,0],.34,mapId)||house&&Math.abs(supportAt(x,z,base+.2,.333,mapId)-base)>.04)continue;
  for(const e of people){
   if(e.pid===me.pid||!e.pose||!e.hp)continue;
   const [a,b,c]=e.pose,dx=a-x,dz=c-z,dy=b-eye,t=Math.hypot(dx,dy,dz)||.001;
   if(t<1.4)occupied+=180;
   if(teams&&e.team===me.team)continue;
   near=Math.min(near,t);
   if(t<wallRange([x,eye,z],[dx/t,dy/t,dz/t],mapId))seen++
  }
  const value=-occupied+(me.deaths?near-12*seen:0)+(i===(slot+me.deaths)%points.length?1:0);
  if(value>best){best=value;choice=points[i]}
 }
 if(!choice&&house)return spawnSpot(people,me,mode,mapId,turn,0);
 if(!choice)throw Error('Spawn area is obstructed');
 const [x,z,base=1]=choice;
 return [x,base+1.72,z,approachLane(x,z,Math.atan2(x-cx,z+12.8-q),mapId,base)]
}
