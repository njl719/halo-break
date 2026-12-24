
// One opaque seat key per tab and room. Invite URLs carry only a short code.
const messages={locked:'请让房主在对局开始前调整设置',options:'房间设置无效',auth:'身份已失效，请重进房间',code:'请输入 7 位房号',missing:'房间不存在或已过期',full:'房间已满，请等待空位',name:'昵称支持 1 到 12 个汉字、字母、数字、短横线或下划线',notReady:'至少需要两名玩家，组队时两边都要有人',teamFull:'这队已有 3 名玩家',reconnect:'连接已在另一页面接管，请重新加入',offline:'连接中断，正在尝试恢复'};
const roomURL=code=>location.origin+'/#room='+code;
const serverTime=()=>Date.now()+(net?.offset||0);
const hostNow=()=>net?.room?.host===net?.me?.pid;
const friends=(a,b)=>net.room.mode==='team'&&a.team===b.team;
const nameOf=pid=>net.members.find(m=>m.pid===pid)?.nick||'离场玩家';
let queued=false,teamMode='team';
async function roomRequest(n,request){
 const {secret,link,code}=n;
 const res=await fetch('/api/room',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({
  cast:4,secret,link,code,pid:n.me?.pid,mapId:n.room?.mapId||0,venue:n.room?.venue||0,pool:n.room?.pool||0,turn:n.room?.turn||0,...request
 }),signal:AbortSignal.timeout(6500)});
 const json=await res.json();
 if(!res.ok||json.error)throw Error(json.error||'offline');
 return json
}
function storedSeat(code){
 try{if(code)return sessionStorage.getItem('seat.'+code)||crypto.randomUUID()}catch{}
 return crypto.randomUUID()
}
async function enterRoom(creating){
 if(net||queued)return;
 let nick=$('entryNick').value.trim().normalize("NFKC");
 let code=creating?null:$('roomInput').value.trim().toUpperCase();
 if(!/^[\p{L}\p{N}_-]{1,12}$/u.test(nick)){entryNotice(messages.name);return}
 if(!creating&&!/^[A-Z2-9]{7}$/.test(code)){entryNotice(messages.code);return}
 if(!kit){entryNotice('正在装载角色，请稍后');return}
 queued=true;$('confirmRoom').disabled=true;$('entryStatus').textContent='正在连接云巅竞技场…';unlockAudio();
 const training=setupAction==='practice';
 const direct=$('fastLink').checked&&!!window.RTCPeerConnection;
 const n={secret:storedSeat(code),code,link:nonce(),seq:0,direct,stamp:0,peers:new Map(),
  actors:new Map(),members:[],packets:[],pending:0,turn:0,playing:false,ping:0,alert:0,step:0,nextSync:0,nextMail:0,lastSuccess:0,offset:0,inflight:new Set(),faults:0,posted:0};
 try{
  const startAt=Date.now();
  const data=await roomRequest(n,{a:creating?'create':'join',mode:teamMode,suit,nick,direct,blade:bladeId,mail:direct,...(creating?rules:{})});
  n.code=data.room.code;
  try{sessionStorage.setItem('seat.'+n.code,n.secret);localStorage.skyNick=nick}catch{}
  if(!training)save('direct',direct?'1':'0');
  if(creating)rememberSetup();
  $('nick').value=nick;
  history.replaceState(null,'',roomURL(n.code));
  net=n;
  $('setup').close();
  acceptResponse(n,data,startAt);
  n.nextSync=performance.now()+250;
  confirmTone();
  if(training&&net===n){
   await roomAction('start',{practice:true});
   if(n===net&&n.playing&&detached&&(!touchMode||W>H))start()
  }
 }catch(err){
  entryNotice(messages[err.message]||'连接失败，请重新加入');if(net===n)leaveRoom()
 }finally{queued=false;$('confirmRoom').disabled=false}
}
function parseMember(m,mapId){
 let pose=null;
 if(m.pose)try{let a=JSON.parse(m.pose);if(validPose(a,mapId))pose=a}catch{}
 return {...m,suit:legacySuit(m.suit),pose}
}
function acceptResponse(n,data,startAt){
 if(n!==net||data.room.turn<n.turn||data.room.turn===n.turn&&(data.now<n.stamp||n.room?.report&&!data.room.report))return;
 let received=Date.now(),ping=received-startAt,offset=data.now-(received+startAt)/2;
 if(!n.stamp||Math.abs(n.offset-offset)>1800)n.offset=offset;
 else if(ping<Math.max(300,n.ping*1.8))n.offset+=.17*(offset-n.offset);
 n.ping=n.ping?.79*n.ping+.21*ping:ping;
 n.lastSuccess=received;n.faults=0;
 const before=n.members,prev=n.me,room=data.room,newRound=room.turn!==n.turn;
 const members=data.members.map(m=>parseMember(m,room.mapId)),my=members.find(m=>m.pid===room.me);
 if(!my)return;
 const prevHost=n.room?.host;
 // A slow client may first hear about the previous finish in the next
 // countdown. Credit that frozen report once without interrupting gameplay.
 if(newRound&&n.playing&&prev&&data.previous?.turn===n.turn){
  const missed=frozenRows(data.previous);
  if(missed?.some(m=>m.pid===prev.pid)){
   const result=summaryFor({...n,room:data.previous,results:missed});
   if(result&&!result.restored)tell('上局'+result.headline+'　+'+result.award.gain+' XP')
  }
 }
 if(!cinema.playing&&!booth.fromRound)selectArena(room.mapId);
 n.members=members;n.me=my;n.room=room;n.stamp=data.now;n.turn=room.turn;
 if(!room.turn||newRound){n.results=null;n.final=null}
 if(room.report&&!n.results){
  const saved=frozenRows(room);
  if(saved)n.results=saved.map(m=>({...m,suit:legacySuit(m.suit)}))
 }
 if(prevHost&&prevHost!==room.host){
  if(honours.open)$('again').textContent=room.host===my.pid?'再来一局':'准备下一局';
  if(room.host===my.pid)tell('你已成为房主')
 }
 checkSignals(n,before);
 meshUpdate(n,data.wires);
 if(data.warning)tell(messages[data.warning]||'房间状态发生变化，请重试');
 if(n.playing&&newRound)clearDuel(n);
 if(!n.playing&&!room.report&&room.ends>data.now)beginDuel(n);
 if(n.playing){
  acceptBattle(n,newRound?[]:before,newRound?null:prev);
  if(n.results)finishDuel(n);
  else if(room.ends<=data.now)n.nextSync=Math.min(n.nextSync,performance.now()+120)
 }
 if(!n.playing){
  if(n.results&&!n.final&&n.results.some(r=>r.pid===my.pid)){
   const final=summaryFor(n);
   if(final&&!final.restored)showHonours(final,true)
  }
  if(!newRound&&prev){
   for(let m of members)if(!m.bot&&!before.some(b=>b.pid===m.pid)){tell(m.nick+' 加入了房间');confirmTone()}
  }
  drawRoom(n)
 }
}
function connectionFault(n,e){
 if(n!==net)return;
 if(['auth','missing','reconnect'].includes(e.message)){leaveRoom(false);tell(messages[e.message]);return}
 n.faults++;
 if(n.faults===2)tell('正在恢复连接…');
 n.nextSync=performance.now()+Math.min(2200,160*n.faults)
}
async function roomAction(a,extra={}){
 const n=net;
 if(!n||n.action)return;
 n.action=true;
 const since=Date.now();
 try{
  const data=await roomRequest(n,{a,seq:++n.seq,mail:n.direct,...extra});
  acceptResponse(n,data,since)
 }catch(err){connectionFault(n,err);tell('操作未确认，请检查连接')}finally{n.action=false}
}
async function syncRoom(n,urgent=false){
 if(n!==net||n.pending>=(urgent?3:2))return;
 const now=performance.now(),route=routing(n);
 const hasMail=n.direct&&route.total>0&&now>=n.nextMail;
 const requestedTurn=n.turn,seq=++n.seq,body={a:'sync',seq,mail:hasMail,close:!!n.room.ends&&serverTime()>=n.room.ends&&!n.room.report};
 if(hasMail)n.nextMail=now+((route.up<route.total)?.62:2.8)*1000;
 const interval=n.playing?(route.all&&!n.members.some(m=>m.bot)?455:Math.max(152,Math.min(340,n.ping*.51))):n.members.length>1?795:1260;
 n.nextSync=now+interval;
 const since=Date.now();
 if(n.playing){
  body.life=n.me.deaths;
  body.pose=playerPose();
  body.attack=!!n.attacked;
  const pad=describeDrop(n.room,serverTime());
  if(wantsPad(pad,n.me))body.take=pad.wave;
  if(!n.shotPending&&n.packets.length){
   body.shots=n.packets.splice(0,7);
   n.shotPending=seq
  }
 }
 n.pending++;
 try{
  let result=await roomRequest(n,body);
  if(body.attack&&requestedTurn===n.turn&&n.turn===result.room.turn&&n.me.deaths===body.life)n.attacked=false;
  acceptResponse(n,result,since)
 }catch(e){
  if(body.shots&&n===net&&n.playing&&requestedTurn===n.turn&&n.me.deaths===body.life)n.packets.unshift(...body.shots.filter(s=>s.at>serverTime()-4000));
  if(requestedTurn===n.turn)connectionFault(n,e)
 }finally{
  n.pending--;
  if(n.turn===requestedTurn&&n.shotPending===seq){n.shotPending=0;if(n.packets.length)n.nextSync=0}
 }
}
function networkTick(){
 const n=net;if(!n)return;
 let now=performance.now();
 if(n.playing&&n.direct&&now>n.nextFrame){broadcast(n);n.nextFrame=now+34}
 const ready=n.playing&&n.packets.length&&!n.shotPending;
 if(ready||now>=n.nextSync)syncRoom(n,ready)
}
setInterval(networkTick,17);
function leaveRoom(announce=true){
 const n=net;if(!n)return;
 if(announce)roomRequest(n,{a:'leave'}).catch(()=>{});
 for(const key of n.peers.keys())dropPeer(n,key);
 for(const d of document.querySelectorAll('dialog[open]'))d.close();
 hideHonours();closeForge();clearDuel(n);net=null;selectArena(0);
 history.replaceState(null,'',location.pathname);
 $('squad').hidden=true;menu()
}
window.addEventListener('online',()=>{if(net)net.nextSync=0});
window.addEventListener('pageshow',()=>{if(net)net.nextSync=0});
document.addEventListener('visibilitychange',()=>{if(net&&!document.hidden)net.nextSync=0});
