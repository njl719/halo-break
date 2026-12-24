
// Input uses the same incremental wall slide as walking. The impulse is not
// extrapolated over the network, which prevents drift beyond the end of a dash.
const directional={left:0,wait:0,step:V(),steady:setting('steady',matchMedia('(prefers-reduced-motion: reduce)').matches?'1':'0')==='1'};
const DASH_TIME=.158,DASH_LOCK=4.2;
$('steady').checked=directional.steady;
$('steady').onchange=e=>{directional.steady=e.target.checked;save('steady',+directional.steady)};
function clearDash(){
 directional.left=directional.wait=0;
 $('pulseBtn').textContent='闪步';$('pulseBtn').classList.remove('charging')
}
function dashEnergy(){return Math.sin(pi*directional.left/DASH_TIME)}
function triggerDash(){
 const n=net;
 if(!race&&(!n?.playing||!n.me.hp||serverTime()<n.room.began))return;
 if(detached||revive||directional.wait>0||!left)return;
 const x=horizontal||Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
 let z=-vertical||Number(keys.has('KeyS'))-Number(keys.has('KeyW'));
 if(!x&&!z)z=-1;
 directional.step.set(x,0,z).normalize().applyAxisAngle(V(0,1,0),yaw);
 directional.left=DASH_TIME;directional.wait=DASH_LOCK;
 aiming=false;$('adsBtn').classList.remove('lit');inspect=0;
 $('pulseBtn').classList.add('charging');
 sample('swish',.4,1.21);tone(210,46,.14,.064);if(n)n.nextSync=0
}
function consumeDash(dt){
 if(!directional.left)return 0;
 const prev=directional.left/DASH_TIME;
 directional.left=Math.max(0,directional.left-dt);
 const next=directional.left/DASH_TIME;
 if(!directional.left&&net)net.nextSync=0;
 // Integral of a half-sine velocity pulse gives 2.26 world units.
 return 1.13*(Math.cos(pi*next)-Math.cos(pi*prev))
}
const reactions=['','戴冠','比心','笑哭'];
function visibleReaction(m){
 return m?.emote&&m.emoteAt&&serverTime()-m.emoteAt<2150?m.emote:0
}
function reaction(id){
 const n=net;if(!n||n.action)return;
 if(n.me.emoteAt&&serverTime()-n.me.emoteAt<1930)return;
 if(!id)id=n.playing?(n.cycleMood||0)%3+1:(n.cycleMood??1)%3+1;
 n.cycleMood=id;n.pulse={id,at:performance.now()};
 confirmTone();roomAction('emote',{emote:id})
}
$('partyBtn').onclick=()=>reaction();
function checkSignals(n,before){
 const me=n.me;
 if(n.playing&&n.room.collected&&n.room.collected!==n.lastPickup){
  n.lastPickup=n.room.collected;
  if(n.room.collector===me.pid){
   tone(590,860,.16,.089);tone(1130,1480,.196,.066,'sine',.084);
   notify('拿到补给　生命恢复',1.04)
  }
 }
 if(!before?.length)return;
 for(const m of n.members){
  const last=before.find(b=>b.pid===m.pid);
  if(visibleReaction(m)&&m.emoteAt!==last?.emoteAt){
   if(!n.playing)tell((m.pid===me.pid?'我':m.nick)+'　'+['','这把我来！','配合漂亮 ♡','真的没哭！'][m.emote]);
   if(!n.playing||m.pid===me.pid)tone([0,740,880,660][m.emote],1180,.14,.051,'sine',.043)
  }
 }
}
function drawReaction(c,x,y,id,life){
 c.save();c.translate(x,y+Math.cos(age*6)*3);c.globalAlpha=clamp(life*6);
 const swell=.93+.09*Math.sin(Math.min(1,1-life)*pi*4);
 c.scale(swell,swell);c.lineJoin='round';c.lineCap='round';
 c.fillStyle='#10213bea';c.strokeStyle=['',lemon,'#ff92b3',cyan][id];c.lineWidth=2;
 c.beginPath();c.arc(0,0,25,0,2*pi);c.fill();c.stroke();
 const stroke=(col,width)=>{c.strokeStyle=col;c.lineWidth=width;c.stroke()};
 const fill=col=>{c.fillStyle=col;c.fill()};
 if(id===1){
  c.beginPath();c.moveTo(-16,-8);for(const [dx,dy] of [[-7,0],[0,-13],[7,0],[16,-8],[12,9],[-12,9]])c.lineTo(dx,dy);
  c.closePath();fill('#ffb933');stroke('#ffef91',2.5);
  c.beginPath();c.arc(0,3,2.4,0,2*pi);fill('#fff')
 }else if(id===2){
  c.beginPath();c.moveTo(0,14);c.bezierCurveTo(-34,-8,-9,-23,0,-9);c.bezierCurveTo(9,-23,34,-8,0,14);
  fill('#ff5682');stroke('#ffb1d3',2.3)
 }else{
  c.beginPath();c.arc(0,0,17,0,2*pi);fill('#ffcf46');
  for(const s of [-1,1]){
   c.beginPath();c.arc(7*s,-3,3.45,pi,2*pi);stroke('#331937',2.6);
   c.beginPath();c.ellipse(14*s,3,3.4,6,-.62*s,0,pi*2);fill('#68defe')
  }
  c.beginPath();c.arc(0,1,9,0,pi);fill('#682647');
  c.beginPath();c.moveTo(-5,2);c.lineTo(5,2);stroke('#fff9dd',2)
 }
 c.restore()
}
let cachePoint=null;
function padModels(){
 const base=group(world),orb=group(base),ring=group(base);
 for(let j=0;j<8;j++){
  const a=j*pi/4;
  box(ring,j%2?aqua:0x8cfff4,Math.sin(a)*.576,.021,Math.cos(a)*.576,.214,.036,.08,true).rotation.y=a
 }
 cyl(ring,0x15556b,0,.02,0,.417,.029,'y',16);
 cyl(ring,0x56ffdf,0,.052,0,.336,.022,'y',16,true);
 armor(orb,0x163c5b,0,0,0,.526,.526,.339,.22);
 for(let s of [-1,1]){
  box(orb,aqua,0,0,.181*s,.329,.1,.023,true);
  box(orb,aqua,0,0,.181*s,.101,.329,.023,true);
  box(orb,aqua,.27*s,0,0,.019,.223,.049,true);
  box(orb,aqua,.27*s,0,0,.019,.055,.203,true)
 }
 for(let i=0;i<2;i++){
  const hoop=mesh(orb,arcMesh,i?0x85ecff:0xffffff,0,0,0,true);
  hoop.rotation.set(pi*.5,.318,i?.49:-.49)
 }
 bake(orb);bake(ring);
 cachePoint={base,orb,ring}
}
const arcMesh=new T.TorusGeometry(.426,.009,5,36);
function wantsPad(pad,me){
 return pad?.live&&me.hp>0&&me.hp<100&&!revive&&pos.y<3.90&&Math.hypot(pos.x-pad.x,pos.z-pad.z)<DROP_REACH
}
function hideSupply(){if(cachePoint)cachePoint.base.visible=false}
function tickDash(dt){
 if(directional.wait){
  directional.wait=Math.max(0,directional.wait-dt);
  const txt=directional.wait?Math.ceil(directional.wait)+'s':'闪步';
  if($('pulseBtn').textContent!==txt)$('pulseBtn').textContent=txt;
  if(!directional.wait){$('pulseBtn').classList.remove('charging');tone(720,990,.059,.022)}
 }
}
function tickAction(n,t,dt){
 tickDash(dt);
 const level=difficultyAt(n.room,n.members);
 if(n.adjusted!==level){
  n.adjusted=level;notify('人机难度　'+difficultyNames[level],1.31)
 }
 if(n.room.mapId===SCHOOL&&!n.room.venue&&n.room.seconds===300){
  const now=activeDistrict(n.room,t);
  if(now!==n.district){
   if(n.district!=null&&now>n.district)notify('集结区转移至　'+schoolFocus(now)[2],2.2);
   n.district=now
  }
 }
 const drop=n.pad=describeDrop(n.room,t);
 if(!drop){hideSupply();return}
 if(!cachePoint)padModels();
 const {base,orb,ring}=cachePoint;
 base.visible=true;base.position.set(drop.x,1.012,drop.z);
 ring.rotation.y=age*1.91;
 ring.scale.setScalar(.92+.11*Math.sin(age*6.1));
 orb.visible=drop.live;orb.rotation.y=age*1.69;
 orb.position.y=.759+.123*Math.sin(age*4.06)+2.117*(1-clamp(drop.delta/396))**2;
 if(wantsPad(drop,n.me)&&n.askWave!==drop.wave){n.nextSync=0;n.askWave=drop.wave}
 if(n.waveAnnouncement!==drop.wave){
  n.waveAnnouncement=drop.wave;
  tone(941,1260,.116,.051);tone(1240,1460,.21,.035,'sine',.097)
 }
}
function actionHud({c,txt,rect,line,circle,map,screenPos,X,Y,w,h}){
 const n=net,m=n.me,pad=n.pad,energy=dashEnergy();
 if(pad){
  const [px,py]=map(pad.x,pad.z),[a,b,ok]=screenPos(V(pad.x,2.54,pad.z));
  const ink=pad.live?cyan:lemon;
  if(px>34&&px<149&&py>32&&py<200){circle(px,py,8+1.89*Math.sin(age*8),ink,1.88);
  line(px-4,py,px+4,py,ink,2.3);line(px,py-4,px,py+4,ink,2.3)}
  const d=Math.hypot(pos.x-pad.x,pos.z-pad.z);
  if(ok&&a>56&&a<w-56&&b>151&&b<h-130&&(!scoped||d<4)&&Math.hypot(a-X,b-Y)>69){
   const line=pad.live?'补给  '+Math.round(d)+'m':'投放  '+Math.ceil(-pad.delta/1000)+'s';
   rect(a-49,b-22,98,31,'#091729d9');txt(line,a,b,17,ink,'center')
  }
  if(!pad.live)txt('补给即将投放',32,347,16,ink)
 }
 if(n.room.target)txt('人机  '+difficultyNames[n.adjusted]+(n.room.curve&&n.members.filter(p=>!p.bot).length===1?'  ↕':''),32,293,15,cyan);
 if(energy>.02&&!directional.steady){
  c.save();c.globalAlpha=energy*.54;
  for(let i=0;i<24;i++){
   const a=i*2.4,p=Math.cos(a)*X,q=Math.sin(a)*Y,s=.81+.14*Math.cos(i*123+age*12);
   line(X+p*s,Y+q*s,X+p*1.24,Y+q*1.24,i%4?cyan:'#fff',i%2?2:3)
  }
  c.restore()
 }
 if(!touchMode&&ads<.45){
  const k=directional.wait;txt(k?'E  '+k.toFixed(1)+'s':'E  闪步',301,h-66,18,k?'#b4c4de':cyan);
  rect(301,h-54,76,6,'#253a54');rect(301,h-54,76*(1-k/DASH_LOCK),6,cyan)
 }
 if(n.pulse&&performance.now()-n.pulse.at<1900)drawReaction(c,X,Y+104,n.pulse.id,1-(performance.now()-n.pulse.at)/1900)
}
