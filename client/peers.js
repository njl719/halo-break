
// Consent-gated motion channel. The server remains the authority for all
// combat outcomes. Every packet is scoped to a connection, round and life.
const PEER_GRACE_MS=310;
const nonce=()=>crypto.randomUUID().replaceAll('-','').slice(0,16);
function dropPeer(n,pid){
 const p=n.peers.get(pid);
 if(!p)return;
 n.peers.delete(pid);
 try{p.dc?.close();p.pc.close()}catch{}
}
function sendPeer(p,body){
 if(p?.dc?.readyState==='open'&&p.dc.bufferedAmount<3500){
  try{p.dc.send(body);return true}catch{}
 }
 return false
}
function bindChannel(n,p,dc){
 if(p.dc||dc.label!=='pilot'||n!==net||n.peers.get(p.pid)!==p){dc.close();return}
 p.dc=dc;
 dc.onopen=()=>{p.up=performance.now();p.last=p.up;sendPeer(p,'sync-v2');sendPeer(p,'p'+p.up)};
 dc.onmessage=ev=>{
  if(n!==net||p!==n.peers.get(p.pid)||typeof ev.data!=='string'||ev.data.length>512)return;
  const at=performance.now(),body=ev.data;
  // Negotiate ordering without breaking six-field packets from older tabs.
  if(body==='sync-v2'){p.sharedSeq=true;return}
  if(body[0]==='p'&&body.length<30){sendPeer(p,'q'+body.slice(1));return}
  if(body[0]==='q'){
   const rtt=at-Number(body.slice(1));if(rtt>=0&&rtt<3000){p.rtt=Math.round(rtt);p.last=at}
   return
  }
  if(!n.playing||at-p.received<8)return;
  p.received=at;
  let packet;
  try{packet=JSON.parse(body)}catch{return}
  if(!Array.isArray(packet)||packet.length!==6)return;
  let [turn,life,seq,pose,alert,sender]=packet;
  if(!Number.isSafeInteger(sender)||sender<0||sender>1e14)return;
  const mem=n.members.find(m=>m.pid===p.pid);
  if(!mem||mem.link!==p.link||turn!==n.room.turn||life!==mem.deaths||!Number.isSafeInteger(seq)||p.seq>=seq||!validPose(pose,n.room.mapId)||!pools[n.room.pool].includes(pose[5])||!walkable(pose,NET_RADIUS))return;
  if(p.sharedSeq&&seq<=mem.seq)return;
  p.last=p.update=at;p.seq=seq;
  receivePose(mem,pose,true,sender);
  if(alert===1&&at-p.alert>145){n.nextSync=0;p.alert=at}
 };
 dc.onclose=()=>{p.dropped=performance.now()};
 dc.onerror=()=>{}
}
async function handshake(n,mem,signal){
 let outgoing=!signal,p;
 try{
  dropPeer(n,mem.pid);
  let pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.cloudflare.com:3478'}]});
  p={pc,pid:mem.pid,link:mem.link,sid:signal?.sid||nonce(),seq:-1,up:0,received:-1,last:0,alert:-1,update:-1,started:performance.now(),rtt:null};
  n.peers.set(mem.pid,p);
  pc.ondatachannel=e=>bindChannel(n,p,e.channel);
  if(outgoing)bindChannel(n,p,pc.createDataChannel('pilot',{ordered:false,maxRetransmits:0}));
  else await pc.setRemoteDescription({type:'offer',sdp:signal.sdp});
  await pc.setLocalDescription(outgoing?await pc.createOffer():await pc.createAnswer());
  if(pc.iceGatheringState!=='complete'){
   await new Promise(resolve=>{
    const done=()=>{clearTimeout(timeout);pc.onicegatheringstatechange=null;resolve()};
    const timeout=setTimeout(done,1800);
    pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')done()}
   })
  }
  if(n!==net||p!==n.peers.get(mem.pid))return;
  const {sdp,type}=pc.localDescription;
  await roomRequest(n,{a:'signal',to:mem.pid,signal:{sdp,type,remote:mem.link,sid:p.sid}})
 }catch{if(p)p.dropped=performance.now()}
}
function meshUpdate(n,mail){
 if(!n.direct)return;
 for(const [id,p] of n.peers){
  if(!n.members.some(m=>m.pid===id&&m.link===p.link&&m.direct))dropPeer(n,id)
 }
 for(const m of n.members){
  if(!m.direct||m.pid===n.me.pid)continue;
  const p=n.peers.get(m.pid),outgoing=n.me.pid<m.pid;
  if(outgoing&&(!p||((p.dropped||p.pc.connectionState==='failed'||!p.up)&&performance.now()-p.started>23000))){
   handshake(n,m);continue
  }
  if(p?.dc?.readyState==='open'&&performance.now()-(p.lastPing||0)>2200){
   p.lastPing=performance.now();sendPeer(p,'p'+p.lastPing)
  }
  let notice=mail?.find(w=>w.sender===m.pid);
  if(!notice)continue;
  let sig;
  try{sig=JSON.parse(notice.offer)}catch{continue}
  if(sig.remote!==n.link||sig.link!==m.link)continue;
  if(!outgoing&&sig.type==='offer'&&sig.sid!==p?.sid)handshake(n,m,sig);
  else if(outgoing&&p&&sig.type==='answer'&&sig.sid===p.sid&&!p.answer){
   p.answer=true;
   p.pc.setRemoteDescription({type:'answer',sdp:sig.sdp}).catch(()=>{p.dropped=performance.now()})
  }
 }
}
function peerUp(p){
 return p?.dc?.readyState==='open'&&performance.now()-p.last<5400
}
function broadcast(n,alert=0){
 if(!n.playing||!n.direct||!n.peers.size||!n.me.hp)return;
 const data=JSON.stringify([n.room.turn,n.me.deaths,++n.seq,playerPose(),alert,Math.round(performance.now())]);
 for(let p of n.peers.values())sendPeer(p,data)
}
function routing(n){
 let up=0,worst=0,fast=0;
 for(let p of n.peers.values())if(peerUp(p)){
  up++;worst=Math.max(worst,p.rtt||0);if(performance.now()-p.update<PEER_GRACE_MS&&p.update>=0)fast++
 }
 const total=n.members.filter(m=>!m.bot).length-1;
 return {up,worst,fast,total,all:total>0&&fast===total}
}
