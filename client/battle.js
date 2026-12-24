
// Players see immediate recoil and contact cues. Kill and damage feedback is
// emitted exclusively from an authoritative transition in a room snapshot.
function beginDuel(n){
 hideHonours();n.playing=true;closeForge();selectArena(n.room.mapId);
 document.querySelectorAll('dialog[open]').forEach(d=>d.close());
 state='play';release();clearWorld();clearTraces();
 Object.assign(n,{final:null,packets:[],feed:[],hitFlash:0,receivedFrom:null,credit:0,streak:0,killTime:0,feedback:'',attacked:false,
  nextFrame:0,nextSync:0,lastNumber:null,lastAt:0,waitEnd:false,bullet:n.me.bullet||0,life:n.me.deaths,shotPending:0});
 age=kills=deaths=score=hits=shots=combo=top=pain=marker=streak=stepTime=bannerEnd=0;
 for(let p of medics)p.g.visible=false;
 hero=n.me.hp;left=n.room.seconds;
 n.district=null;
 n.previousLoadout=slot;n.largestChain=0;n.bladeKills=0;n.critKills=0;n.deficit=0;n.lastMemo=null;
 restoreRun(n);
 beginReel(n);
 $('pulseBtn').hidden=$('reactBtn').hidden=false;
 n.adjusted=difficultyAt(n.room,n.members);
 if(n.me.pose)shots=n.me.pose[10];
 deployPilot(n,n.me.pose);
 $('backdrop').hidden=$('lobby').hidden=$('squad').hidden=true;
 last=performance.now();updateMusic();
 if(touchMode&&W>H)resumeDuel();else if(document.pointerLockElement===canvas)resumeDuel();else detachDuel();
}
function deployPilot(n,saved=null){
 const me=n.me;
 n.deployment=(n.deployment||0)+1;
 resetPosition();
 if(saved&&walkable(saved,NET_RADIUS)&&me.hp){
  pos.fromArray(saved);yaw=saved[3];pitch=saved[4];slot=saved[5];crouch=saved[6];lift=saved[13]
 }else{
  const [x,y,z,a]=spawnSpot(n.members,me,n.room.mode);pos.set(x,y,z);yaw=a
 }
 runner=lakeBody(pos.x,pos.z,pos.y-1.72+.59*crouch,currentMap);
 if(!weaponChoices().includes(slot))slot=weaponChoices()[0];
 for(let w of guns){w.left=w.cap;w.cd=0}
 n.life=me.deaths;n.attacked=false;n.nextSync=0;n.packets=[];n.receivedFrom=null;
 revive=me.hp?0:Math.max(.01,(me.born-serverTime())/1000);
 select(slot,true);view();stepTime=0
}
function clearDuel(n){
 for(let e of n.actors.values()){disconnectField(e);retireRig(e.rig)}
 n.actors.clear();clearTraces();clearWorld();release();
 if(n.playing&&n.room.pool&&n.previousLoadout!=null)slot=n.previousLoadout;
 n.playing=false;n.packets=[];detached=false;
 for(let p of medics)p.g.visible=true;
 $('mobile').hidden=$('backdrop').hidden=true;
 $('pulseBtn').hidden=$('reactBtn').hidden=true;clearDash();hideSupply();
 if(document.pointerLockElement)document.exitPointerLock()
}
function finishDuel(n){
 for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
 const final=summaryFor(n);
 finishReel(n);clearDuel(n);
 state='menu';age=0;cam.fov=66;cam.updateProjectionMatrix();select(slot,true);
 updateMusic();n.renderKey=null;drawRoom(n);
 if(final)showHonours(final,true)
}
function playerPose(){
 return [pos.x,runner?runner.y+1.72-.59*crouch:pos.y,pos.z,yaw,pitch,slot,crouch,ads,reload>0?1-reload/wep.reload:0,Math.min(1,walking),shots,vel.x,runner?.flight>0?-runner.sign*8.22:vel.z,lift,sprint].map(x=>Math.round(x*1000)/1000)
}
function makeRemote(m,p){
 const avatar=rig(m.suit,world);
 const entity={rig:avatar,m,target:p.slice(),view:p.slice(),ts:-1,life:m.deaths,steps:0,stamp:performance.now(),loud:-1,gunCount:p[10],direct:false,seen:false};
 net.actors.set(m.pid,entity);return entity
}
function receivePose(mem,p,fast,sender=mem.ts){
 const n=net;
 if(!n?.playing||mem.pid===n.me.pid||!mem.hp||!walkable(p,NET_RADIUS))return;
 let e=n.actors.get(mem.pid);
 if(e&&(e.rig.index!==mem.suit||e.m.link!==mem.link)){disconnectField(e);retireRig(e.rig);n.actors.delete(mem.pid);e=null}
 if(!e)e=makeRemote(mem,p);
 const reset=e.life!==mem.deaths;
 if(reset){
  e.life=mem.deaths;e.view=p.slice();e.gunCount=p[10];e.loud=-1;e.steps=0;
  e.rig.travel=null;e.rig.flinch=e.rig.pop=e.rig.step=0;e.latestPeerSeq=-1
 }
 if(!fast&&mem.ts<=e.ts&&!reset)return;
 if(!fast)e.ts=mem.ts;
 else{
  const peer=n.peers.get(mem.pid);
  if(peer?.sharedSeq)e.latestPeerSeq=peer.seq
 }
 const t=performance.now();
 if(p[10]>e.gunCount&&!reset){
  e.rig.pop=1;e.loud=age;
  const center=V(p[0],p[1]-.21,p[2]);
  const ray=V(0,0,-1).applyEuler(new T.Euler(p[4],p[3],0,'YXZ'));
  sampleShot(p[5],e);
  const start=center.clone().addScaledVector(ray,.76);
  if(p[5]<4)showTrace(start,center.clone().addScaledVector(ray,Math.min(32,obstruction(new T.Ray(center,ray)))),n.room.mode==='team'?mem.team:1)
 }
 if(p[8]>0&&e.target[8]===0)sample('lock',.26,.9,0,e);
 e.gunCount=Math.max(p[10],e.gunCount);
 pushSample(e,p,fast,t,sender,reset);
 e.stamp=t;e.target=p.slice();e.direct=fast;e.m=mem;
}
function acceptBattle(n,prior,prev){
 const me=n.me;
 for(const [id,e] of n.actors)if(!n.members.some(m=>m.pid===id)){
  disconnectField(e);retireRig(e.rig);n.actors.delete(id)
 }
 for(const m of n.members){
  const old=prior.find(b=>b.pid===m.pid),mine=m.pid===me.pid;
  const change=old&&m.deaths>old.deaths;
  let e=n.actors.get(m.pid);
  if(e&&(e.m.link!==m.link||e.rig.index!==m.suit)){
   disconnectField(e);retireRig(e.rig);n.actors.delete(m.pid);e=null
  }
  if(e){e.m=m;e.rig.root.visible=!!m.hp&&!!m.pose}
  if(!mine&&m.pose&&m.hp){
   const peer=n.peers.get(m.pid);
   const fresh=peer&&peer.link===m.link&&peer.update>=0&&performance.now()-peer.update<PEER_GRACE_MS;
   const stale=e&&e.latestPeerSeq!=null&&m.seq<=e.latestPeerSeq;
   if(!e||e.life!==m.deaths||(!fresh&&!stale))receivePose(m,m.pose,false)
  }
  if(change){
   const shooter=n.members.find(h=>h.pid===m.source);
   n.feed.unshift({a:shooter?.nick||'离场玩家',b:m.nick,hit:!!m.head,self:m.source===me.pid,victim:mine,g:m.weapon||0,at:age});
   n.feed=n.feed.slice(0,4);
   markHighlight(n,m);
   if(e){shatter({obj:{position:e.rig.root.position.clone().add(V(0,1.1,0))}});e.rig.root.visible=false}
  }
  if(!old||!m.wound||m.wound===old.wound)continue;
  if(mine){
   pain=1;n.receivedFrom=n.actors.get(m.source)?.view?.slice()||null;
   layer(826,163,.18,.43,0);tone(109,52,.155,.159);
   if(!me.hp){
    held=false;setAim(false);combo=n.streak=0;
    revive=Math.max(.01,(me.born-serverTime())/1000);
    tilt=-.126;reload=inspect=fireBuffer=0;n.packets=[];n.nextSync=0;
    sample('scatter',.36,.48);tone(550,103,.46,.06,'triangle')
   }
  }else if(m.source===me.pid&&e){
   const amount=Math.max(0,old.hp-m.hp);
   e.rig.flinch=1;marker=.17;perfect=!!m.head;hits++;combo++;
   const point=V(...e.view.slice(0,3));if(!m.head)point.y-=.48;
   if(amount)events.push({kind:'hit',p:point,follow:change?null:m.pid,value:amount,crit:perfect,kill:!!change,t:0});
   impact(!!change,perfect,.5);
   if(change){
    n.streak++;n.largestChain=Math.max(n.largestChain,n.streak);
    if(m.weapon>=4)n.bladeKills++;
    if(m.head)n.critKills++;
    streak=.96;n.killTime=age;n.feedback=m.nick;
    const chord=clamp(n.streak-1,0,4);tone(740*1.12**chord,990*1.12**chord,.145,.073,'triangle',.036);
    tone(1480*1.12**chord,1318,.29,.041,'sine',.11)
   }
  }else if(e)e.rig.flinch=1
 }
 if(prev&&!prev.hp&&me.hp){
  revive=pain=0;
  if(n.life!==me.deaths)deployPilot(n);
  tone(440,920,.225,.079);notify('已重新部署',.85);n.nextSync=0
 }
 const diff=n.room.mode==='team'?(me.team?n.room.blue-n.room.red:n.room.red-n.room.blue):Math.max(0,(n.room.leaderKills??Math.max(...n.members.map(m=>m.kills)))-me.kills);
 n.deficit=Math.max(n.deficit,diff);
 if(!n.results)rememberRun(n);
 hero=me.hp;kills=me.kills;deaths=me.deaths;score=me.damage;
 n.bullet=Math.max(n.bullet,me.bullet)
}
function advanceRemote(n,dt){
 let now=performance.now();
 for(const e of n.actors.values()){
  const m=e.m,p=e.view,t=poseAt(e,now),a=e.rig;
  a.root.visible=!!m.hp&&now-e.stamp<5500;
  if(!a.root.visible)continue;
  let period=(now-e.stamp)/1000;
  followPose(e,p,t,dt);
  const friendly=friends(n.me,m);
  let tint=m.shield>serverTime()?3:n.room.mode==='team'?m.team:1;
  a.ring.material=a.status.material=teamMats[tint];
  a.ring.scale.setScalar(tint===3?1.24+.1*Math.sin(age*12):1);
  a.blade=m.blade||0;a.mood=visibleReaction(m);animateRig(a,p,dt,age);
  const pace=a.travel.pace;
  if(pace>.29&&p[13]<.03&&age>=e.steps&&period<.43){
   stepSound(e,pace,p[6]);e.steps=age+.349/pace
  }
  e.seen=clearPath(pos,V(p[0],p[1],p[2]))||clearPath(pos,V(p[0],p[1]-.43,p[2]));updateField(e)
 }
}
const rayTube=new T.CylinderGeometry(1,1,1,5),traceMats=[0x61fffa,0xff6539,0xffed98].map(color=>new T.MeshBasicMaterial({color,depthWrite:false,blending:T.AdditiveBlending,transparent:true})),traces=[];
function showTrace(a,b,tint){
 const diff=b.clone().sub(a),length=diff.length();
 if(length<.26)return;
 const m=new T.Mesh(rayTube,traceMats[tint]);
 m.position.copy(a).lerp(b,.5);m.scale.set(.018,length,.018);m.quaternion.setFromUnitVectors(V(0,1,0),diff.normalize());
 world.add(m);traces.push({m,time:.079});
 if(tint===2&&length<44){
  for(let i=0;i<4;i++){
   let p=new T.Mesh(sparkGeo,scraps[i%2]);
   p.position.copy(b);p.scale.set(.017,.032,.014);
   world.add(p);shards.push({m:p,v:diff.clone().multiplyScalar(-rand()*2).add(V(rand()*2-1,rand()*2,rand()*2-1)),life:.157+rand()*.149})
  }
 }
}
function clearTraces(){while(traces.length)world.remove(traces.pop().m)}
function advanceTraces(dt){
 for(let i=traces.length-1;i>=0;i--){
  let f=traces[i];f.time-=dt;f.m.scale.x=f.m.scale.z=Math.max(.001,f.time*.173);
  if(f.time<=0){world.remove(f.m);traces.splice(i,1)}
 }
}
function duelShoot(){
 const n=net,t=serverTime();
 if(detached||state!=='play'||!n.me.hp||revive||reload||swap||wep.cd>0||!wep.left||t<n.room.began||t>=n.room.ends||Date.now()-n.lastSuccess>5500)return;
 spendRound();view();
 let count=slot===2?10:1,spread=dispersion(),out=[],o=cam.position.toArray(),shielded=false;
 let direction=V();
 for(let i=0;i<count;i++){
  let angle=rand()*2*pi,r=Math.sqrt(rand())*spread;
  direction.set(r*Math.cos(angle),r*Math.sin(angle),-1).normalize().applyQuaternion(cam.quaternion);
  const d=direction.toArray();
  let near=Math.min(slot>=4?wep.reach:100,obstruction(new T.Ray(cam.position,direction))),target=null;
  for(const e of n.actors.values()){
   if(!e.m.hp||!e.rig.root.visible)continue;
   const h=avatarHit(o,d,e.view,e.view[6]);
   if(h.distance<near){near=h.distance;target=e}
  }
  const point=cam.position.clone().addScaledVector(direction,near);
  if(target&&!friends(n.me,target.m)){
   if(target.m.shield>t)shielded=true;
   else{
    out.push({uid:target.m.pid,version:target.m.deaths,p:[...target.view.slice(0,3),target.view[6]],dir:d});
    n.hitFlash=age+.094
   }
  }
  if(slot<4&&i<3)events.push({kind:'shot',p:point,t:0});
  if(i===0){
   const start=cam.position.clone().add(V(.18*(1-ads),-.15,-.78).applyQuaternion(cam.quaternion));
   if(slot<4&&near>1)showTrace(start,point,2)
  }
 }
 const first=n.me.shield>t;
 n.attacked=true;n.bullet++;
 if(shielded)notify('对方处于重生保护',.55);
 if(out.length){
  const at=clamp(Math.max(Math.floor(t),n.lastAt+gunspec[slot].interval),Math.floor(t)-80,Math.floor(t)+70);
  n.lastAt=at;n.packets.push({n:n.bullet,g:slot,at,o,hits:out});
  if(n.packets.length>13)n.packets.shift()
 }
 if(out.length||first)n.nextSync=0;
 broadcast(n,out.length?1:0);
 recoilStep()
}
function advanceDuel(dt){
 const n=net,t=serverTime();
 age+=dt;left=clamp((n.room.ends-t)/1000,0,n.room.seconds);
 tickAction(n,t,dt);
 let countdown=Math.max(0,Math.ceil((n.room.began-t)/1000));
 if(n.lastNumber!==countdown){
  if(countdown<=3&&n.lastNumber!==null)tone(countdown?760:1020,countdown?660:1430,.129,.077);
  n.lastNumber=countdown
 }
 if(!n.me.hp){
  revive=Math.max(.01,(n.me.born-t)/1000);
  if(t>=n.me.born-65&&n.life!==n.me.deaths)deployPilot(n)
 }
 if(!countdown&&!revive&&left&&n.me.hp&&Date.now()-n.lastSuccess<5500)move(dt);
 handleWeapon(dt);advanceRemote(n,dt);advanceTraces(dt);
 if((held&&slot<2)||fireBuffer>0)duelShoot();
 if(left<=0&&!n.waitEnd){n.waitEnd=true;n.nextSync=0}
}
function sortedTeam(){return [...net.members].sort((a,b)=>b.kills-a.kills||b.damage-a.damage||a.deaths-b.deaths||a.joined-b.joined)}
