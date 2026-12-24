import {DROP_REACH,DROP_EVERY,FIRST_DROP,OPEN_MS,pickupFor} from '../shared/variants.mjs';
type Query=(sql:string,...args:unknown[])=>D1PreparedStatement;

// Pickup pads have more clearance than their radius on every map. Only a
// recent, living actor in the current turn can take an unclaimed pad.
export function takeOrb(q:Query,ops:D1PreparedStatement[],code:string,pid:string,link:string,turn:number,life:number,
 mapId:number,wave:number,now:number,secret:string|null,botKey?:string,venue=0){
 if(!Number.isSafeInteger(wave)||wave<0||wave>14||turn<1)return;
 const id=(turn+wave-1)%3;
 const [x,z]=pickupFor(mapId,turn,id,wave,120,venue);
 const [xl,zl]=pickupFor(mapId,turn,id,wave,300,venue);
 // Trust the room's persisted duration for every pickup, including late waves.
 const centre='(CASE WHEN rooms.seconds=300 THEN ? ELSE ? END)';
 const key=crypto.randomUUID(),start=FIRST_DROP+wave*DROP_EVERY;
 ops.push(q(`UPDATE rooms SET collected=?,wave=?,collector=?,pickKey=? WHERE code=? AND turn=? AND supply=1
  AND mapId=? AND venue=? AND began+?<=? AND began+?>? AND ends>? AND report IS NULL AND wave<?
  AND EXISTS(SELECT 1 FROM seats s WHERE s.pid=? AND s.room=rooms.code AND s.link=? AND s.turn=rooms.turn
   AND ${botKey?'s.bot>0 AND rooms.botKey=?':'s.bot=0 AND s.secret=?'} AND s.hp>0 AND s.hp<100 AND s.seen>0
   AND s.deaths=? AND s.ts>? AND s.pose IS NOT NULL AND json_extract(s.pose,'$[1]')<3.90
   AND (json_extract(s.pose,'$[0]')-${centre})*(json_extract(s.pose,'$[0]')-${centre})+(json_extract(s.pose,'$[2]')-${centre})*(json_extract(s.pose,'$[2]')-${centre})<=?)`,
  now,wave,pid,key,code,turn,mapId,venue,start,now,start+OPEN_MS,now,now,wave,pid,link,botKey||secret,life,now-700,xl,x,xl,x,zl,z,zl,z,DROP_REACH*DROP_REACH));
 ops.push(q('UPDATE seats SET hp=min(100,hp+35) WHERE pid=? AND hp>0 AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND pickKey=?)',pid,code,key))
}
// Record a closed-choice count, never an account, channel, address or message.
export function vote(q:Query,ops:D1PreparedStatement[],code:string,pid:string,secret:string,link:string,turn:number,topic:number,now:number){
 const day=Math.floor(now/86400000),bucket=day+'.'+topic;
 ops.push(q(`INSERT INTO pulse(bucket,day,topic,votes)
  SELECT ?,?,?,1 WHERE EXISTS(SELECT 1 FROM seats s JOIN rooms r ON s.room=r.code
  WHERE s.pid=? AND s.room=? AND s.secret=? AND s.link=? AND s.bot=0 AND s.seen>0 AND s.noted<?
   AND s.turn=? AND s.turn=r.turn AND r.turn>0 AND r.ends<=? AND s.joined<r.ends)
  ON CONFLICT(bucket) DO UPDATE SET votes=votes+1`,bucket,day,topic,pid,code,secret,link,turn,turn,now));
 ops.push(q(`UPDATE seats SET noted=? WHERE pid=? AND room=? AND secret=? AND link=? AND seen>0 AND turn=?
  AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND turn=? AND ends<=?)`,turn,pid,code,secret,link,turn,code,turn,now))
}
