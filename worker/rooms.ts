import {NET_RADIUS} from '../shared/skyway.mjs';
import {takeOrb,vote} from './rules';
import {pools,opinions,validRule} from '../shared/variants.mjs';
import {seedBots,reconcile,styleBots,stepBots,type Snapshot,type Participant} from './sparring';
import {LIMIT, PRESENCE, LIFE_MS, SHIELD_MS, gunspec, validPose, walkable, wallRange, avatarHit, damageAt} from "../shared/combat.mjs";

const send=(value:unknown,status=200)=>Response.json(value,{status,headers:{"cache-control":"private, no-store"}});
const fail=(error:string,status=400)=>send({error},status);
const uuid=(s:unknown)=>typeof s==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(s);
const tag=(s:unknown)=>typeof s==="string"&&/^[a-f0-9]{16}$/.test(s);
const int=(n:unknown,min=0,max=1e10)=>Number.isSafeInteger(n)&&Number(n)>=min&&Number(n)<=max;
const publicId=()=>crypto.randomUUID().replaceAll("-","").slice(0,16);
const roomCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(7)),i=>"ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[i%32]).join("");
const seatFields="pid,link,nick,team,suit,direct,joined,seen,turn,ready,seq,pose,ts,hp,born,shield,kills,deaths,damage,source,wound,weapon,head,bullet,bot,blade,emote,emoteAt,brain,lastShot";
const hostQuery="SELECT pid FROM seats WHERE room=? AND seen>? AND bot=0 ORDER BY joined,pid LIMIT 1";
type Query=(sql:string,...args:unknown[])=>D1PreparedStatement;

// Compute damage from a bounded reconstruction of the scene the client saw.
// Only the Worker may mutate HP and award eliminations. Tokens never leave the owner.
function fireOps(q:Query,ops:D1PreparedStatement[],v:any,now:number,aiKey?:string){
 const {pid,secret,link,code,turn,life,mapId=0,pool=0}=v;
 if(!int(mapId,0,4)||!int(pool,0,3))return;
 if(!Array.isArray(v.shots)||v.shots.length>7||!int(life)||!int(turn))return;
 for(const shot of v.shots){
  if(!shot||!int(shot.n,1,1e8)||!int(shot.g,0,5)||!pools[pool].includes(shot.g)||!int(shot.at,now-4500,now+1500)||!walkable(shot.o,.15,mapId))continue;
  const {o,at,n,g}=shot;
  if(!Array.isArray(shot.hits)||shot.hits.length<1||shot.hits.length>(g===2?10:1))continue;
  const hits=new Map<string,{uid:string;loss:number;head:number;version:number;p:number[]}>();
  for(const h of shot.hits){
   if(!h||!tag(h.uid)||h.uid===pid||!int(h.version)||!walkable(h.p,0,mapId)||!Array.isArray(h.dir)||h.dir.length!==3||!h.dir.every(Number.isFinite)||Math.abs(Math.hypot(...h.dir)-1)>.001)continue;
   const y=Number(h.p[3]);if(!Number.isFinite(y)||y<0||y>1)continue;
   const {distance,zone}=avatarHit(o,h.dir,h.p,y);
   if(!(distance<wallRange(o,h.dir,mapId)&&!(g>=4&&distance>gunspec[g].reach)))continue;
   const prev=hits.get(h.uid);
   hits.set(h.uid,{uid:h.uid,loss:(prev?.loss||0)+damageAt(g,zone,distance),head:Math.max(prev?.head||0,+(zone===2)),version:h.version,p:h.p});
  }
  if(hits.size===0)continue;
  const permit=crypto.randomUUID();
  ops.push(q(`UPDATE seats SET bullet=?,permit=?,lastShot=?,shield=0 WHERE pid=? AND room=? AND ${aiKey?"bot>0 AND EXISTS(SELECT 1 FROM rooms r WHERE r.code=seats.room AND r.botKey=?)":"bot=0 AND secret=?"} AND link=?
   AND turn=? AND deaths=? AND hp>0 AND born<=? AND seen>0 AND bullet<? AND lastShot<=?
   AND EXISTS (SELECT 1 FROM rooms WHERE code=? AND turn=? AND began<=? AND ends>? AND report IS NULL AND mapId=? AND pool=?)
   AND pose IS NOT NULL AND abs(json_extract(pose,'$[0]')-?)<4.5 AND abs(json_extract(pose,'$[2]')-?)<4.5
   AND abs(json_extract(pose,'$[1]')-?)<2.78`,
   n,permit,at,pid,code,aiKey||secret,link,turn,life,now,n,at-Math.floor(gunspec[g].interval*.8),code,turn,now,now,mapId,pool,o[0],o[2],o[1]));
  for(const h of hits.values()){
   ops.push(q(`UPDATE seats SET hp=max(0,hp-?),taken=min(hp,?),landed=?,source=?,wound=?,weapon=?,head=?,
   deaths=deaths+(hp<=?),born=CASE WHEN hp<=? THEN ? ELSE born END,
   shield=CASE WHEN hp<=? THEN ? ELSE shield END
   WHERE pid=? AND room=? AND turn=? AND deaths=? AND hp>0 AND shield<=? AND born<=? AND seen>?
   AND EXISTS (SELECT 1 FROM seats s JOIN rooms r ON s.room=r.code WHERE s.pid=? AND s.permit=? AND (r.mode='ffa' OR s.team<>seats.team))
   AND pose IS NOT NULL AND abs(json_extract(pose,'$[0]')-?)<min(6.8,2.1+max(0,?-ts)*.0086)
   AND abs(json_extract(pose,'$[2]')-?)<min(6.8,2.1+max(0,?-ts)*.0086)
   AND abs(json_extract(pose,'$[1]')-?)<min(2.85,1.48+max(0,?-ts)*.012)`,
   h.loss,h.loss,permit,pid,now,g,h.head,h.loss,h.loss,now+LIFE_MS,h.loss,now+LIFE_MS+SHIELD_MS,
   h.uid,code,turn,h.version,now,at,now-6000,pid,permit,h.p[0],now,h.p[2],now,h.p[1],now));
  }
  ops.push(q(`UPDATE seats SET kills=kills+(SELECT count(*) FROM seats WHERE room=? AND landed=? AND hp=0),
    damage=damage+COALESCE((SELECT sum(taken) FROM seats WHERE room=? AND landed=?),0) WHERE pid=? AND permit=?`,
    code,permit,code,permit,pid,permit));
 }
}

export async function multiplayer(req:Request,db:D1Database){
 if(!db)return fail("offline",503);
 if(req.method!=="POST"||!req.headers.get("content-type")?.startsWith("application/json"))return fail("method",405);
 if(Number(req.headers.get("content-length"))>24000)return fail("size",413);
 const raw=await req.text();if(raw.length>22000)return fail("size",413);
 let v;
 try{v=JSON.parse(raw)}catch{return fail("json")}
 if(!v||!uuid(v.secret)||!tag(v.link))return fail("auth",403);
 const {a,secret,link}=v,now=Date.now(),active=now-PRESENCE;
 const entering=a==="create"||a==="join",code=a==="create"?roomCode():v.code;
 if(typeof code!=="string"||!/^[A-Z2-9]{7}$/.test(code))return fail("code");
 const q:Query=(sql,...args)=>db.prepare(sql).bind(...args),ops:D1PreparedStatement[]=[];
 // Freeze a result before any lobby action can alter teams or names.
 const freeze=q(`UPDATE rooms SET report=(
   SELECT json_group_array(json_object('pid',pid,'nick',nick,'team',team,'kills',kills,'deaths',deaths,'damage',damage,'joined',joined,'bot',bot,'blade',blade,'suit',suit))
   FROM seats WHERE room=rooms.code AND turn=rooms.turn AND (seen>rooms.began OR kills>0 OR damage>0 OR deaths>0)
  ) WHERE code=? AND ends>0 AND ends<=? AND report IS NULL`,code,now);
 // The request can cross the deadline after leaving a client. Freeze before
 // changing presence or bot quotas, even if that client did not set close.
 if(a!=="create"&&a!=="signal"&&a!=="leave")ops.push(freeze);
 const {target=0,difficulty=1,mapId=0,venue=0,blade=0,seconds=120,pool=0,supply=0,curve=0}=v;
 if(!validRule({mapId,venue,seconds,pool,supply,curve}))return fail("options");
 if(!int(mapId,0,4)||!int(blade,0,2))return fail("options");
 if((a==="create"||a==="settings")&&(!(target===0||int(target,2,LIMIT))||!int(difficulty,0,2)))return fail("options");
 let pid=v.pid;
 if(entering){
  if(typeof v.nick!=="string"||!/^([\p{L}\p{N}_-]){1,12}$/u.test(v.nick)||!int(v.suit,0,9))return fail("name");
  // Keep cached clients compatible without admitting a retired look.
  if(v.suit<4)v.suit=4;
  if(a==="create"){
   if(!["ffa","team"].includes(v.mode))return fail("mode");
   ops.push(q("DELETE FROM rooms WHERE code IN (SELECT code FROM rooms WHERE created<? LIMIT 10)",now-86400000));
   ops.push(q("INSERT INTO rooms(code,mode,created,mapId,venue,target,difficulty,seconds,pool,supply,curve) VALUES(?,?,?,?,?,?,?,?,?,?,?)",code,v.mode,now,mapId,venue,target,difficulty,seconds,pool,supply,curve))
  }
  pid=publicId();
  // One atomic insert keeps simultaneous joins below capacity and balances the squads.
  ops.push(q(`INSERT INTO seats (pid,secret,room,link,nick,team,suit,direct,joined,seen,turn,born,shield,blade)
   SELECT ?,?,r.code,?,?,(SELECT count(*) FILTER(WHERE team=0)>count(*) FILTER(WHERE team=1) FROM seats WHERE room=r.code AND seen>? AND bot=0),
     ?,?,?,?,r.turn,?,?,?
   FROM rooms r WHERE r.code=? AND r.created>? AND
    ((SELECT count(*) FROM seats WHERE room=r.code AND seen>? AND bot=0)<? OR EXISTS(SELECT 1 FROM seats WHERE secret=? AND room=r.code AND seen>?))
   ON CONFLICT(secret) DO UPDATE SET link=excluded.link,seq=0,seen=excluded.seen,direct=excluded.direct,
   nick=excluded.nick,suit=excluded.suit,blade=excluded.blade,team=CASE WHEN seats.seen<=? AND seats.turn<>excluded.turn THEN excluded.team ELSE seats.team END,
   joined=CASE WHEN seats.seen<=? THEN excluded.joined ELSE seats.joined END,
   turn=excluded.turn,
   kills=CASE WHEN seats.turn=excluded.turn THEN seats.kills ELSE 0 END,
   deaths=CASE WHEN seats.turn=excluded.turn THEN seats.deaths ELSE 0 END,
   damage=CASE WHEN seats.turn=excluded.turn THEN seats.damage ELSE 0 END,
   bullet=CASE WHEN seats.turn=excluded.turn THEN seats.bullet ELSE 0 END,
   ready=CASE WHEN seats.turn=excluded.turn THEN seats.ready ELSE 0 END,
   hp=CASE WHEN seats.turn=excluded.turn THEN seats.hp ELSE 100 END,
   pose=CASE WHEN seats.turn=excluded.turn THEN seats.pose ELSE NULL END,
   born=CASE WHEN seats.turn=excluded.turn THEN seats.born ELSE excluded.born END,
   shield=CASE WHEN seats.turn=excluded.turn THEN seats.shield ELSE excluded.shield END,
   source=CASE WHEN seats.turn=excluded.turn THEN seats.source ELSE NULL END,
   wound=CASE WHEN seats.turn=excluded.turn THEN seats.wound ELSE 0 END
   WHERE seats.room=excluded.room AND seats.bot=0 AND (
     seats.seen>? OR seats.turn<>excluded.turn OR
     (SELECT mode FROM rooms WHERE code=seats.room)='ffa' OR
     (SELECT count(*) FROM seats t WHERE t.room=seats.room AND t.team=seats.team AND t.seen>? AND t.bot=0)<3
   )`,pid,secret,link,v.nick,active,v.suit,+!!v.direct,now,now,now,now+SHIELD_MS,blade,code,now-86400000,active,LIMIT,secret,active,active,active,active,active));
  if(a==="create"&&target)ops.push(seedBots(q,code,now));
  ops.push(reconcile(q,code,now,active));
 }else{
  if(!tag(pid))return fail("auth",403);
  const own="pid=? AND secret=? AND link=? AND room=? AND seen>0 AND bot=0";
  const self=[pid,secret,link,code];
  if(a==="leave"){
   await db.batch([freeze,q("UPDATE seats SET seen=0,ready=0,direct=0,pose=NULL WHERE "+own,...self),reconcile(q,code,now,active),styleBots(q,code,now,active)]);
   return send({ok:true})
  }
  if(a==="signal"){
   const sig=v.signal;
   if(!tag(v.to)||v.to===pid||!sig||!tag(sig.sid)||!tag(sig.remote)||!["offer","answer"].includes(sig.type)||typeof sig.sdp!=="string"||sig.sdp.length>12500)return fail("wire");
   const info=JSON.stringify({sid:sig.sid,remote:sig.remote,type:sig.type,sdp:sig.sdp,link});
   const result=await q(`INSERT INTO wires(pair,sender,recipient,offer,stamp)
    SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM seats WHERE ${own} AND direct=1)
    AND EXISTS(SELECT 1 FROM seats WHERE pid=? AND room=? AND link=? AND direct=1 AND seen>?)
    ON CONFLICT(pair) DO UPDATE SET offer=excluded.offer,stamp=excluded.stamp`,pid+v.to,pid,v.to,info,now,...self,v.to,code,sig.remote,active).run();
   return send({ok:result.meta.changes===1})
  }
  if(!["start","team","ready","sync","settings","emote","equip","note"].includes(a)||!int(v.turn)||!int(v.seq,1,1e14))return fail("input");
  ops.push(q(`UPDATE seats SET joined=CASE WHEN seen<=? THEN ? ELSE joined END,seen=max(seen,?) WHERE ${own} AND (seen>? OR (
    (SELECT count(*) FROM seats WHERE room=? AND bot=0 AND seen>?)<? AND
    ((SELECT mode FROM rooms WHERE code=?)='ffa' OR (SELECT count(*) FROM seats s WHERE s.room=? AND s.bot=0 AND s.seen>? AND s.team=seats.team)<3)))`,
   active,now,now,...self,active,code,active,LIMIT,code,code,active));
  if(a==="settings"){
   ops.push(q(`UPDATE rooms SET mapId=?,venue=?,target=?,difficulty=?,seconds=?,pool=?,supply=?,curve=? WHERE code=? AND turn=? AND ends<=?
    AND (?=(${hostQuery})) AND EXISTS(SELECT 1 FROM seats WHERE ${own})`,
    mapId,venue,target,difficulty,seconds,pool,supply,curve,code,v.turn,now,pid,code,active,...self));
   if(target)ops.push(seedBots(q,code,now))
  }
  if(a==="note"&&int(v.topic,0,opinions.length-1))vote(q,ops,code,pid,secret,link,v.turn,v.topic,now);
  if(a==="equip"){
   ops.push(q("UPDATE seats SET blade=? WHERE "+own,blade,...self))
  }
  if(a==="emote"&&int(v.emote,1,3)){
   ops.push(q("UPDATE seats SET emote=?,emoteAt=? WHERE "+own+" AND emoteAt<=?",v.emote,now,...self,now-1900))
  }
  if(a==="start")ops.push(reconcile(q,code,now,active),styleBots(q,code,now,active));
  if(a==="team"&&int(v.team,0,1)){
   ops.push(q(`UPDATE seats SET team=?,ready=0 WHERE ${own} AND
   (SELECT count(*) FROM seats WHERE room=? AND seen>? AND bot=0 AND team=?)<3 AND
   EXISTS(SELECT 1 FROM rooms WHERE code=? AND ends<=? AND mode='team')`,v.team,...self,code,active,v.team,code,now))
  }else if(a==="ready"){
   ops.push(q("UPDATE seats SET ready=? WHERE "+own+" AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND ends<=?)",+!!v.ready,...self,code,now))
  }else if(a==="start"){
   const began=now+(v.practice?3250:5500);
   ops.push(q(`UPDATE rooms SET turn=turn+1,began=?,ends=?+seconds*1000,report=NULL,botTick=0,botKey=NULL,
    wave=-1,collector=NULL,collected=0,pickKey=NULL,
    lastRule=json_object('mapId',mapId,'venue',venue,'target',target,'difficulty',difficulty,'mode',mode,'seconds',seconds,'pool',pool,'supply',supply,'curve',curve,
     'prior',CASE WHEN report IS NOT NULL THEN json_object('turn',turn,'began',began,'ends',ends,
       'lastRule',json_remove(COALESCE(lastRule,'{}'),'$.prior'),'report',report) END) WHERE code=? AND turn=? AND ends<=?
    AND (?=(${hostQuery})) AND EXISTS(SELECT 1 FROM seats WHERE ${own})
    AND (SELECT count(*) FROM seats WHERE room=? AND seen>?)>=2
    AND (mode='ffa' OR (SELECT count(DISTINCT team) FROM seats WHERE room=? AND seen>?)=2)`,
    began,began,code,v.turn,now,pid,code,active,...self,code,active,code,active));
   ops.push(q(`UPDATE seats SET turn=?,hp=100,pose=NULL,brain=NULL,emote=0,emoteAt=0,ts=0,ready=(bot>0),kills=0,deaths=0,damage=0,born=?,shield=?,lastShot=0,bullet=0,source=NULL,wound=0,landed=NULL
    WHERE room=? AND turn=? AND EXISTS (SELECT 1 FROM rooms WHERE code=? AND began=? AND turn=?)`,
    v.turn+1,began,began+SHIELD_MS,code,v.turn,code,began,v.turn+1))
  }else if(a==="sync"&&int(v.life)&&validPose(v.pose,mapId)&&pools[pool].includes(v.pose[5])&&walkable(v.pose,NET_RADIUS,mapId)){
   ops.push(q(`UPDATE seats SET pose=?,ts=?,seq=?,hp=CASE WHEN hp=0 AND born<=? THEN 100 ELSE hp END,
    shield=CASE WHEN ?=1 AND hp>0 THEN 0 ELSE shield END WHERE ${own} AND seq<? AND turn=? AND deaths=?
    AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND ends>? AND report IS NULL AND turn=? AND mapId=? AND pool=?)`,
   JSON.stringify(v.pose),now,v.seq,now,+!!v.attack,...self,v.seq,v.turn,v.life,code,now,v.turn,mapId,pool));
   fireOps(q,ops,v,now);
   if(int(v.take,0,14))takeOrb(q,ops,code,pid,link,v.turn,v.life,mapId,v.take,now,secret,undefined,venue)
  }
  if(a!=="start")ops.push(reconcile(q,code,now,active))
 }
 if(entering||a==="settings"||a==="team")ops.push(styleBots(q,code,now,active));
 const base=ops.length;
 const snapshot=[q(`SELECT r.code,r.created,r.mode,r.turn,r.began,r.ends,r.report,r.botTick,r.mapId,r.venue,r.pool,r.supply,r.seconds,r.curve,r.wave,r.collector,r.collected,r.lastRule,s.noted,r.target,r.difficulty,s.pid AS me,(${hostQuery}) AS host,
   (SELECT max(kills) FROM seats WHERE room=r.code AND turn=r.turn) AS leaderKills,
   (SELECT sum(kills) FROM seats WHERE room=r.code AND team=0 AND turn=r.turn) AS blue,
   (SELECT sum(kills) FROM seats WHERE room=r.code AND team=1 AND turn=r.turn) AS red
   FROM rooms r LEFT JOIN seats s ON s.room=r.code AND s.secret=? AND s.link=? AND s.seen>?
   WHERE r.code=? AND r.created>?`,code,active,secret,link,active,code,now-86400000),
  q("SELECT "+seatFields+" FROM seats WHERE room=? AND seen>? ORDER BY joined,pid LIMIT 6",code,active)];
 ops.push(...snapshot);
 if(v.mail)ops.push(q("SELECT sender,offer,stamp FROM wires WHERE recipient=? AND stamp>? ORDER BY stamp DESC LIMIT 6",pid,now-25000));
 const results=await db.batch(ops);
 let room=results[base].results[0] as Snapshot|undefined;
 if(!room)return fail("missing",404);
 if(!room.me)return fail(entering?"full":"reconnect",409);
 let members=results[base+1].results as Participant[];
 if(room.target&&room.ends>now){
  const turn=stepBots(q,room,members,now,fireOps);
  if(turn.length){
   const state=await db.batch([...turn,...snapshot]);
   room=state[turn.length].results[0] as Snapshot|undefined;
   if(!room?.me)return fail("reconnect",409);
   members=state[turn.length+1].results as Participant[]
  }
 }
 const appearance=(id:number)=>id<4?4:id===9&&v.cast!==4?8:id;
 const visible=members.map(({brain: _brain,lastShot: _lastShot,...member})=>({...member,suit:appearance(member.suit)}));
 const {botTick: _botTick,...publicRoom}=room;
 // Keep at most one preceding result. Only a participant that missed the
 // transition receives it. Never send the nested report in a shared recipe.
 let previous=null;
 if(publicRoom.lastRule){
  const {prior,...rules}=JSON.parse(publicRoom.lastRule);
  publicRoom.lastRule=JSON.stringify(rules);
  if(!entering&&prior?.turn===v.turn&&prior?.turn===room.turn-1&&prior?.report&&
   JSON.parse(prior.report).some((row:{pid:string})=>row.pid===room!.me)){
   previous={...prior,lastRule:JSON.stringify(prior.lastRule)}
  }
 }
 const wires=v.mail?results[base+2].results:[];
 let warning="";
 if(a==="settings"&&(room.host!==pid||room.ends>now))warning="locked";
 if(a==="start"&&room.turn===v.turn)warning="notReady";
 if(a==="team"&&members.find(x=>x.pid===pid)?.team!==v.team)warning="teamFull";
 if(publicRoom.report&&v.cast!==4)publicRoom.report=publicRoom.report.replace(/"suit":9\b/g,'"suit":8');
 return send({room:publicRoom,members:visible,wires,now,warning,previous})
}
