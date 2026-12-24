import {SCHOOL,CENTER,schoolFocus,sectorTurn} from './campus.mjs';
import {indoorVenues,inWorld} from './interiors.mjs';
// A recipe contains bounded enums, no nicknames, identifiers or scripts.
export const kitNames=['全武器','刀锋对决','街角突击','精确射击'];
export const pools=[[0,1,2,3,4,5],[4,5],[1,2],[0,3]];
export const durations=[30,60,120,300];
export const opinions=['手感很棒','移动或开镜','人机难度','地图与遮挡','联机延迟','按钮与画面'];
export const pickupSpots=[
 [[0,-14],[1,-7],[-1.55,-19]],
 [[3.5,-12.7],[-5.05,-6.6],[5.05,-19]],
 [[1.67,-9],[0,-19],[-1.65,-16.85]],
 [[0,-12.7],[-6.12,-2.5],[6.12,-22.9]],
 [[0,CENTER-16],[-8,CENTER-12],[8,CENTER-20]]
];
export function pickupFor(mapId,turn,id,wave=0,seconds=120,venue=0){
 if(mapId===SCHOOL&&venue){
  const h=indoorVenues[venue-1],offset=Math.min(h.X-1.7,4);return inWorld(h,[0,-offset,offset][id],h.lane).slice(0,2)
 }
 const [x,z]=pickupSpots[mapId][id];
 if(mapId!==SCHOOL)return [x,z];
 const [a,q]=schoolFocus(sectorTurn(turn,seconds,FIRST_DROP+wave*DROP_EVERY));
 return [a+x,q+z+16]
}
export const FIRST_DROP=7300,DROP_EVERY=21000,OPEN_MS=13200,DROP_REACH=1.14;
export function describeDrop(r,now){
 if(!r?.supply||!r.began||now<r.began||now>=r.ends)return null;
 const elapsed=now-r.began-FIRST_DROP;
 const wave=Math.floor((elapsed+4100)/DROP_EVERY);
 const delta=elapsed-wave*DROP_EVERY;
 if(wave<0||wave<=r.wave||delta>=OPEN_MS||now-delta>=r.ends)return null;
 const id=(r.turn+wave-1)%3,[x,z]=pickupFor(r.mapId,r.turn,id,wave,r.seconds,r.venue);
 return {id,wave,x,z,delta,live:delta>=0}
}
export function difficultyAt(room,roster){
 const base=room.difficulty;
 if(!room.curve||!room.target)return base;
 const humans=roster.filter(m=>!m.bot);
 if(humans.length!==1)return base;
 const m=humans[0],delta=m.kills-m.deaths;
 return Math.max(0,Math.min(2,base+(delta>=5?2:delta>=2?1:delta<=-2?-1:0)))
}
export function recipe(room){
 return 'A'+(room.mode==='team'?'T':'F')+[room.mapId,room.target,room.difficulty,durations.indexOf(room.seconds),room.pool,room.supply,room.curve].join('')+(room.venue||'')
}
export function readRecipe(value){
 if(typeof value!=='string'||!/^A[TF][0-4][023456][012][0-3][0-3][01][01](?:[1-9]|[12][0-9]|3[012])?$/.test(value))return null;
 const [mapId,target,difficulty,duration,pool,supply,curve]=Array.from(value.slice(2,9),Number);
 const venue=Number(value.slice(9));
 if(venue&&mapId!==SCHOOL)return null;
 return {mode:value[1]==='T'?'team':'ffa',mapId,target,difficulty,seconds:durations[duration],pool,supply,curve,...(venue?{venue}:{})}
}
export function validRule(o){
 const {pool,seconds,supply,curve,venue=0}=o;
 if(!Number.isInteger(venue)||venue<0||venue>(o.mapId===SCHOOL?indoorVenues.length:0))return false;
 return Number.isInteger(pool)&&!!pools[pool]&&durations.includes(seconds)&&[0,1].includes(supply)&&[0,1].includes(curve)
}
