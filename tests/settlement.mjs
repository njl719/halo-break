// Exercise the real room worker with its migrations in an isolated database.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {build} from 'esbuild';
import {adjudicate,placeFor,roundKey,reward,frozenRows} from '../shared/journey.mjs';
import {spotlight} from '../client/encore.mjs';
const output=await build({entryPoints:['worker/rooms.ts'],bundle:true,platform:'node',format:'esm',write:false});
const {multiplayer}=await import('data:text/javascript;base64,'+Buffer.from(output.outputFiles[0].contents).toString('base64'));
const db=new DatabaseSync(':memory:');
for(const file of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort()){
 db.exec(readFileSync('drizzle/'+file,'utf8'))
}
const database={
 prepare(sql){
  return {bind:(...args)=>({run:()=>({results:db.prepare(sql).all(...args)})})}
 },
 async batch(ops){
  db.exec('BEGIN');
  try{const rows=ops.map(op=>op.run());db.exec('COMMIT');return rows}
  catch(e){db.exec('ROLLBACK');throw e}
 }
};
let clock=1789051000000;
const realClock=Date.now;
Date.now=()=>clock;
function seat(nick,suit){return {secret:crypto.randomUUID(),link:crypto.randomUUID().replaceAll('-','').slice(0,16),nick,suit,seq:0,turn:0,mapId:0,cast:4,direct:false}}
async function visit(p,a,extra={}){
 const response=await multiplayer(new Request('https://test.invalid/api/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...p,a,seq:++p.seq,...extra})}),database);
 const r=await response.json();
 assert.equal(response.status,200,a+' '+r.error);
 if(r.room)Object.assign(p,{pid:r.room.me,code:r.room.code,turn:r.room.turn});
 return r
}
function credit(p,k,d=0){
 db.prepare('UPDATE seats SET kills=?, damage=? WHERE pid=?').run(k,d,p.pid)
}
function presence(){
 db.prepare('UPDATE seats SET seen=? WHERE seen>0').run(clock)
}
try{
 const A=seat('Ember',6),B=seat('Gold',5),C=seat('Drop',4);
 await visit(A,'create',{mode:'team',seconds:30});clock+=11;
 await visit(B,'join',{code:A.code});clock+=11;await visit(C,'join',{code:A.code});
 let state=await visit(A,'start',{practice:true});
 const {began,ends}=state.room;
 clock=began+100;presence();await visit(B,'sync');await visit(C,'sync');
 credit(C,5,525);credit(B,3,388);
 await visit(C,'leave');
 clock=ends-101;presence();
 state=await visit(B,'sync');
 assert.equal(state.room.leaderKills,5);assert.equal(state.room.report,null);
 clock=ends+5;
 const frozen=(await visit(A,'sync',{close:false})).room;
 assert.equal(frozenRows(frozen).length,3);
 assert.equal(typeof frozen.report,'string');
 let rows=frozenRows(frozen),r=adjudicate('team',rows,A.pid);
 assert.equal(r.won,true);assert.deepEqual(r.tally,[5,3]);
 assert.equal(spotlight(r,rows).star.pid,A.pid);
 assert.equal(spotlight(r,rows).mvp,false);
 assert.equal(adjudicate('team',rows,B.pid).won,false);
 assert.equal(spotlight(adjudicate('team',rows,B.pid),rows).star.pid,C.pid);
 const first=reward({},roundKey(frozen),{...r.me,won:r.won,seconds:30,blades:0,chain:0,map:0});
 assert.equal(first.profile.wins,1);
 const replay=reward(first.profile,roundKey(frozen),{...r.me,won:r.won,seconds:30,blades:0,chain:0,map:0});
 assert.equal(replay.gain,0);assert.equal(replay.profile.rounds,1);
 // A delayed sync can carry a timestamp that precedes the frozen snapshot.
 const pose=[0,2.72,0,0,0,0,0,0,0,0,0,0,0,0,0];
 clock=ends-27;await visit(B,'sync',{pose,life:0,attack:true});
 assert.equal(db.prepare('SELECT pose FROM seats WHERE pid=?').get(B.pid).pose,null);
 clock=ends+50;
 const next=await visit(A,'start',{practice:true});
 assert.equal(next.room.turn,2);
 const late=await visit(B,'sync');
 assert.equal(late.previous.report,frozen.report);
 assert.equal(late.previous.lastRule,frozen.lastRule);
 assert.equal(late.previous.turn,1);
 assert.equal(late.room.report,null);
 assert.equal(Object.hasOwn(JSON.parse(late.room.lastRule),'prior'),false);
 assert.equal((await visit(B,'sync')).previous,null);
 const guest=seat('Later',7);
 assert.equal((await visit(guest,'join',{code:A.code})).previous,null);
 clock=next.room.ends+2;presence();
 const two=await visit(A,'sync');
 assert.equal(adjudicate('team',frozenRows(two.room),A.pid).tied,true);
 assert.equal(spotlight(adjudicate('team',frozenRows(two.room),A.pid),frozenRows(two.room)),null);
 await visit(A,'start');
 const back=await visit(B,'sync',{turn:2});
 assert.equal(back.previous.turn,2);
 assert.equal(Object.hasOwn(JSON.parse(back.previous.lastRule),'prior'),false);
 assert.equal(back.previous.report,two.room.report);
 assert.equal(frozenRows({...frozen,report:'invalid'}),null);
 const ffa=[4,4,2,2].map((kills,pid)=>({kills,pid,team:pid%2,damage:pid*78,deaths:1,joined:pid}));
 for(const m of ffa){
  const result=adjudicate('ffa',ffa,m.pid);
  assert.equal(result.won,false);
  assert.equal(result.tied,m.kills===4);
  assert.deepEqual(placeFor(ffa,m),{rank:m.kills===4?1:3,shared:true});
  assert.equal(spotlight(result,ffa),null)
 }
 console.log('Verified final snapshots, late arrival, MVP, ties, XP idempotence, 3 turns and delayed writes.')
}catch(e){console.error(e.message);throw new Error('Room settlement check failed: '+String(e.message).slice(0,180))}
finally{Date.now=realClock;db.close()}
