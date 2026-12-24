import {takeOrb} from './rules';
import {describeDrop,DROP_REACH} from '../shared/variants.mjs';
import {BRAIN_INTERVAL,simulate} from '../shared/ai.mjs';
import {SHIELD_MS} from '../shared/combat.mjs';

import type {rooms,seats} from '../db/schema';
export type Snapshot=Omit<typeof rooms.$inferSelect,'botKey'|'pickKey'>&{me:string|null;host:string|null;noted:number;red:number;blue:number};
export type Participant=Omit<typeof seats.$inferSelect,'secret'|'room'|'noted'|'permit'|'landed'|'taken'>;
type Update={pid:string;link:string;life:number;pose:number[];brain:unknown;attack:boolean;shot:unknown};
type Query=(sql:string,...args:unknown[])=>D1PreparedStatement;

// Reserved seats never count against human capacity. Unusable private keys
// and a separate bot marker keep them out of the peer transport and election.
export function seedBots(q:Query,code:string,now:number){
 return q(`WITH names(id,nick) AS (VALUES(1,'青柠'),(2,'脉冲'),(3,'泡芙'),(4,'阿焰'),(5,'织星'),(6,'可可'))
 INSERT INTO seats(pid,secret,room,link,nick,team,suit,direct,joined,seen,turn,ready,bot,blade)
 SELECT lower(hex(randomblob(8))),'npc-'||hex(randomblob(16)),r.code,lower(hex(randomblob(8))),n.nick,n.id>3,
  CASE n.id WHEN 1 THEN 6 WHEN 2 THEN 7 WHEN 3 THEN 8 WHEN 4 THEN 4 WHEN 5 THEN 5 ELSE 9 END,0,?+n.id,0,r.turn,1,n.id,n.id%3 FROM rooms r CROSS JOIN names n
 WHERE r.code=? AND r.target>0 AND NOT EXISTS(SELECT 1 FROM seats WHERE room=r.code AND bot>0)`,
 now+86400000,code)
}

// Derive all six assignments from the same human census in one write. A
// dormant slot retains this round's points but gets a new body upon reentry.
export function reconcile(q:Query,code:string,now:number,active:number){
 return q(`WITH census AS MATERIALIZED (
  SELECT count(*) FILTER(WHERE team=0) AS b,count(*) FILTER(WHERE team=1) AS r
  FROM seats WHERE room=? AND bot=0 AND seen>?
 ), counts AS MATERIALIZED (
  SELECT b,r,CASE WHEN b+r=0 THEN 0 ELSE max(b+r,target) END AS total,began,ends
  FROM rooms,census WHERE code=?
 ), quota AS MATERIALIZED (
  SELECT max(0,min(total-r,max(b,(total+1)/2))-b) AS blue,
   max(0,total-min(total-r,max(b,(total+1)/2))-r) AS red,began,ends
  FROM counts
 )
 UPDATE seats SET
  seen=CASE WHEN seen=0 THEN ? ELSE 0 END,link=lower(hex(randomblob(8))),
  pose=NULL,brain=NULL,ts=0,ready=1,hp=100,emote=0,emoteAt=0,
  born=max(?,(SELECT began FROM quota)),shield=max(?,(SELECT began FROM quota))+?,
  source=NULL,wound=0,permit=NULL,lastShot=0
 WHERE room=? AND bot>0 AND
 ((seen>0)<>(CASE WHEN bot<=3 THEN bot<=(SELECT blue FROM quota) ELSE bot-3<=(SELECT red FROM quota) END))`,
 code,active,code,now+86400000,now,now,SHIELD_MS,code)
}

// Prefer the local cast without copying a human's suit. The roster is
// fixed when play starts, so a mid-round arrival cannot reskin a target.
export function styleBots(q:Query,code:string,now:number,active:number){
 return q(`WITH theme AS MATERIALIZED (
   SELECT CASE mapId WHEN 0 THEN '[5,8,4,6,7,9]'
    WHEN 1 THEN '[8,4,7,5,6,9]' WHEN 3 THEN '[9,4,8,5,7,6]' ELSE '[6,7,4,9,5,8]' END AS list
   FROM rooms WHERE code=? AND target>0 AND ends<=?
  ), choices AS MATERIALIZED (
   SELECT j.value AS suit,row_number() OVER (ORDER BY j.key) AS slot
   FROM theme,json_each(theme.list) AS j WHERE j.value NOT IN
   (SELECT suit FROM seats WHERE room=? AND bot=0 AND seen>?)
  ), castList AS MATERIALIZED (
   SELECT pid,row_number() OVER (ORDER BY bot) AS slot
   FROM seats WHERE room=? AND bot>0 AND seen>0
  )
  UPDATE seats SET suit=choices.suit FROM choices JOIN castList USING(slot)
  WHERE seats.pid=castList.pid AND seats.suit<>choices.suit`,
 code,now,code,active,code)
}

// A single compare-and-swap gates a complete simulation step. Each pose
// write checks the admission epoch, life and room turn as well as the lease.
export function stepBots(q:Query,room:Snapshot,members:Participant[],now:number,fire:(q:Query,ops:D1PreparedStatement[],shot:unknown,now:number,key:string)=>void){
 if(!room.target||room.ends<=now||!members.some(m=>m.bot)||now-room.botTick<BRAIN_INTERVAL)return [];
 if(now<room.began&&members.every(m=>!m.bot||m.pose))return [];
 const updates:Update[]=simulate(room,members,now);
 if(!updates.length)return [];
 const key=crypto.randomUUID();
 const ops=[q(`UPDATE rooms SET botTick=?,botKey=? WHERE code=? AND turn=? AND botTick=? AND ends>? AND report IS NULL`,
  now,key,room.code,room.turn,room.botTick,now)];
 const data=updates.map(u=>[u.pid,u.link,u.life,u.pose,u.brain,+u.attack]);
 ops.push(q(`UPDATE seats SET pose=json_extract(j.value,'$[3]'),brain=json_extract(j.value,'$[4]'),ts=?,
  hp=CASE WHEN hp=0 AND born<=? THEN 100 ELSE hp END,
  shield=CASE WHEN json_extract(j.value,'$[5]') THEN 0 ELSE shield END
 FROM json_each(?) AS j WHERE seats.pid=json_extract(j.value,'$[0]') AND seats.link=json_extract(j.value,'$[1]')
  AND seats.deaths=json_extract(j.value,'$[2]') AND room=? AND seats.turn=? AND bot>0 AND seen>0
  AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND botKey=?)`,
 now,now,JSON.stringify(data),room.code,room.turn,room.code,key));
 for(const u of updates){
  if(u.shot)fire(q,ops,{pid:u.pid,link:u.link,life:u.life,turn:room.turn,code:room.code,mapId:room.mapId,pool:room.pool,shots:[u.shot]},now,key)
 }
 const pad=describeDrop(room,now);
 if(pad?.live){
  for(const u of updates){
   const m=members.find(p=>p.pid===u.pid);
   if(m&&m.hp>0&&m.hp<100&&u.pose[1]<3.9&&Math.hypot(u.pose[0]-pad.x,u.pose[2]-pad.z)<=DROP_REACH){
    takeOrb(q,ops,room.code,u.pid,u.link,room.turn,u.life,room.mapId,pad.wave,now,null,key,room.venue);break
   }
  }
 }
 return ops
}
