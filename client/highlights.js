
// Rolling scene state stays in memory. No frames, messages or nicknames are
// uploaded. The clip keeps a short lead-in and a short tail after the event.
const cinema={playing:false,recording:null,speed:1,cursor:0};
const REEL_LEAD=5100,REEL_TAIL=2180;
function beginReel(n){
 n.reel={frames:[],best:null,chosen:null,notice:null,next:0,marks:[],tape:[],priority:-1}
}
function markHighlight(n,target){
 const tape=n.reel;if(!tape)return;
 const self=target.source===n.me.pid,down=target.pid===n.me.pid;
 if(!self&&!down)return;
 const now=serverTime();
 const value=self?12+Math.min(5,n.streak)*3+(target.head?3:0)+(target.weapon>=4?2:0)+(n.me.hp&&n.me.hp<25?4:0):1;
 const mark={time:now,self,down,value,who:self?target.suit:n.members.find(m=>m.pid===target.source)?.suit,
  edge:target.weapon>=4,head:!!target.head,chain:self?n.streak+1:0};
 tape.marks.push(mark);
 if(value>=tape.priority){
  tape.best=mark;tape.tape=tape.frames.filter(f=>now-f.time<REEL_LEAD);
  tape.priority=value
 }
}
function viewParts(g){
 const w=guns[g];
 if(g===5)return [katana,katanaGrip,goldHand,(suit===4?goldHand:katanaGrip).getObjectByName('wrist'),sayaInHand,...sayaHands,...leftSleeves,rainKit.scabbard.children.at(-1)];
 if(g===4)return [bladeRoot,bladeFist,goldBlade,(suit===4?goldBlade:bladeFist).getObjectByName('wrist'),bladeKits[bladeId].root,bladeKits[bladeId].orbit];
 return [w.model,w.mag,w.bolt,w.grip,...(w.lenses||[])]
}
function samplePart(m){
 return [m.visible,...m.position.toArray(),...m.quaternion.toArray(),...m.scale.toArray()]
}
function recordFrame(n,now){
 const tape=n.reel;
 if(!tape||now<tape.next||document.hidden||n.room.began>now)return;
 tape.next=now+53;
 const actors=[];
 for(const [pid,e] of n.actors){
  if(!e.rig.root.visible||!e.m.hp||!e.seen)continue;
  actors.push({id:pid,s:e.m.suit,b:e.m.blade,c:e.m.team,m:e.rig.mood,p:e.view.slice(),life:e.life,hit:e.rig.flinch,pop:e.rig.pop,
   gait:gaitKeys.map(k=>e.rig.travel?.[k]||0),smile:e.rig.smiling||0,session:e.m.link})
 }
 const frame={time:now,actors,stepClock:stepTime,move:walking,reloading:reload>0,g:slot,fov:cam.fov,hand:viewParts(slot).map(samplePart),hp:n.me.hp,scope:scoped,optic,power:livePower,fire:shots,
  ads,hit:marker,head:perfect,kills:n.me.kills,stamp:age,hurt:pain,lens:samplePart(cam),step:n.deployment,drop:n.pad,streak:n.streak};
 tape.frames.push(frame);
 while(tape.frames.length>170||now-tape.frames[0].time>8300)tape.frames.shift();
 if(tape.best&&now-tape.best.time<=REEL_TAIL)tape.tape.push(frame)
}
function finishReel(n){
 const tape=n.reel;
 if(!tape?.frames.length)return;
 let f=tape.tape;
 if(!tape.best||f.length<9||f.at(-1).time-f[0].time<1200)f=tape.frames.slice();
 const duration=f.at(-1).time-f[0].time;
 if(duration>790&&f.length>6){
  tape.chosen={frames:f,begin:f[0].time,duration,
   marks:tape.marks.filter(e=>e.time>=f[0].time&&e.time<f.at(-1).time+300),
   map:n.room.mapId,mode:n.room.mode};
 }
 tape.frames=[];tape.marks=[];tape.tape=[]
}
function buildProxy(g){
 const template=viewParts(g),root=group(cinema.overlay),source=[],dest=[];
 for(let m of [guns[g].model,...(g===5?leftSleeves:[])]){
  const proxy=m.clone();root.add(proxy);
  m.traverse(k=>source.push(k));proxy.traverse(k=>dest.push(k))
 }
 return {root,nodes:template.map(k=>dest[source.indexOf(k)])}
}
function playReel(){
 const clip=net?.reel?.chosen;
 if(!clip||!honours.open||cinema.playing)return;
 endPerformance();unlockAudio();
 const overlay=new T.Scene();lighting(overlay,false);
 Object.assign(cinema,{clip,playing:true,cursor:0,paused:false,speed:1,idx:0,actors:new Map(),guns:new Map(),overlay,last:null,played:0});
 $('honours').hidden=true;$('cinema').hidden=false;
 for(const p of medics)p.g.visible=false;
 selectArena(clip.map);
 cinema.overlayCam=eye.clone();cinema.overlayCam.aspect=A;cinema.overlayCam.updateProjectionMatrix();
 $('slowFilm').textContent='慢放 ×0.5';$('toggleFilm').textContent='暂停';
 const enabled=!!(HTMLCanvasElement.prototype.captureStream&&window.MediaRecorder);
 $('orient').hidden=$('encodeFilm').hidden=!enabled;
 $('recordHint').textContent=enabled?'在本机合成游戏画面和音效，返回房间后可在本局详情重看。':'浏览器不支持录制，可本机回放。';
 $('scrub').value=0;updateMusic()
}
function endReplay(back=true){
 if(!cinema.playing)return;
 if(cinema.recording)stopRecording(true);
 for(let actor of cinema.actors.values())retireRig(actor);
 cinema.playing=false;cinema.clip=cinema.overlay=cinema.actors=cinema.guns=cinema.last=null;
 $('cinema').hidden=true;$('honours').hidden=!back;
 hideSupply();cam.fov=66;cam.updateProjectionMatrix();
 selectArena(net?.room.mapId||0);
 for(const p of medics)p.g.visible=!currentMap;
 updateMusic()
}
function seekReel(r){
 const film=cinema;
 film.cursor=film.clip.duration*clamp(r);film.idx=0;film.last=null;film.played=0
}
function adjustPart(target,b,c,x){
 if(!target)return;
 target.visible=b[0];target.position.fromArray(b,1);target.quaternion.fromArray(b,4);target.scale.fromArray(b,8);
 if(c&&x){target.position.lerp(V().fromArray(c,1),x);target.quaternion.slerp(new T.Quaternion().fromArray(c,4),x);target.scale.lerp(V().fromArray(c,8),x)}
}
function moveCast(f,g,x,stamp){
 const v=cinema;
 for(const actor of v.actors.values())actor.root.visible=false;
 for(const slot of f.actors){
  const key=slot.id+'-'+slot.s;
  if(!v.actors.has(key))v.actors.set(key,rig(slot.s,world));
  const actor=v.actors.get(key),next=g.actors.find(n=>n.id===slot.id&&n.life===slot.life&&n.session===slot.session&&n.s===slot.s);
  const p=slot.p.slice();
  if(next&&x){
   for(let j=0;j<15;j++){
    const delta=next.p[j]-p[j];
    if(j!==5&&j!==10)p[j]+=x*(j===3?Math.atan2(Math.sin(delta),Math.cos(delta)):delta)
   }
  }
  actor.root.visible=true;actor.blade=slot.b||0;actor.mood=slot.m;
  // Sample stored phases. Pausing, seeking or rendering a slow replay
  // must never add a frame's worth of extra motion.
  const q=actor.travel??=stillStride();
  actor.playback=true;
  const weight=next?x:0;
  for(let i=0;i<gaitKeys.length;i++){
   const v=slot.gait[i];q[gaitKeys[i]]=next?v+(next.gait[i]-v)*weight:v
  }
  actor.pop=next?slot.pop+(next.pop-slot.pop)*weight:slot.pop;
  actor.flinch=next?slot.hit+(next.hit-slot.hit)*weight:slot.hit;
  actor.smiling=next?slot.smile+(next.smile-slot.smile)*weight:slot.smile;
  actor.ring.material=actor.status.material=teamMats[v.clip.mode==='team'?slot.c:1];
  animateRig(actor,p,0,stamp)
 }
 for(const item of v.guns.values())item.root.visible=false;
 if(!v.guns.has(f.g))v.guns.set(f.g,buildProxy(f.g));
 const model=v.guns.get(f.g);
 model.root.visible=f.hp>0&&!f.scope;
 model.nodes.forEach((part,i)=>adjustPart(part,f.hand[i],g.g===f.g&&f.step===g.step?g.hand[i]:null,x))
}
function renderReplay(dt){
 const v=cinema,{frames,begin,duration}=v.clip;
 if(!v.paused)v.cursor=Math.min(duration,v.cursor+1000*dt*v.speed);
 const t=begin+v.cursor;
 while(v.idx<frames.length-1&&frames[v.idx+1].time<=t)v.idx++;
 const f=frames[v.idx],g=frames[v.idx+1]||f;
 const fraction=g.time-f.time<355?clamp((t-f.time)/Math.max(1,g.time-f.time)):0;
 const stamp=f.stamp+(g.stamp-f.stamp)*fraction;
 const x=f.step===g.step?fraction:0;
 adjustPart(cam,f.lens,g.lens,x);cam.userData.sky.position.copy(cam.position);
 cam.fov=f.fov+x*(g.fov-f.fov);cam.aspect=A;cam.updateProjectionMatrix();
 moveCast(f,g,fraction,stamp);
 if(!v.paused&&v.last){
  if(v.last.fire<f.fire)sampleShot(f.g,null);
  if(f.move>.36&&f.stepClock!==v.last.stepClock)stepSound(null,f.move,0);
  if(f.g!==v.last.g||f.reloading!==v.last.reloading)sample('lock',.32,.9);
  for(const a of f.actors){
   const prev=v.last.actors.find(o=>o.id===a.id&&o.life===a.life);
   if(!prev||a.p[10]<=prev.p[10])continue;
   const distance=Math.hypot(a.p[0]-cam.position.x,a.p[2]-cam.position.z);
   const g=a.p[5];
   sample(['compact','compact','scatter','rail','swish','swish'][g],.46*clamp(4/Math.max(distance,1),.185,1),[.79,1.14,.99,1.02,1,.73][g])
  }
  if(v.last.hp>f.hp)tone(144,60,.127,.086);
  if(v.last.kills<f.kills)impact(true,f.head,.5)
 }
 if(!v.last&&!v.paused)confirmTone();
 if(!v.paused&&v.cursor<duration&&v.cursor+1000*dt*v.speed>=duration-465&&v.cursor<duration-465){
  if(!directional.steady)tone(540,840,.22,.047)
 }
 v.last=f;
 animateArena(stamp,v.paused?0:dt*v.speed);
 if(f.drop&&cachePoint){
  const {orb,base}=cachePoint;base.visible=true;base.position.set(f.drop.x,1.012,f.drop.z);
  orb.visible=!!f.drop.live;orb.position.y=.734+.07*Math.sin(stamp*4);orb.rotation.y=stamp*1.69
 }else hideSupply();
 gpu.clear();gpu.render(world,cam);gpu.clearDepth();
 v.overlayCam.aspect=A;v.overlayCam.updateProjectionMatrix();gpu.render(v.overlay,v.overlayCam);
 replayHud(ctx,W,H,f,t,false);
 $('scrub').value=v.cursor/duration;
 $('runtime').textContent=(v.cursor/1000).toFixed(1)+' / '+(duration/1000).toFixed(1)+'s';
 if(v.recording)recordVideo(f,t);
 if(v.cursor>=duration&&!v.paused){
  v.paused=true;updateMusic();$('toggleFilm').textContent='重播';
  if(v.recording)stopRecording()
 }
}

function replayHud(c,w,h,f,t,exporting){
 c.clearRect(0,0,w,h);c.save();
 const tall=w<h;
 const scale=tall?w/640:h/720;
 c.scale(scale,scale);w/=scale;h/=scale;
 const x=w*.5,y=h*.5;
 function say(str,x,y,size,col='#fff',align='center',limit=w-60){
  c.save();c.font='900 '+size+'px "Microsoft YaHei UI","Microsoft YaHei",Arial';c.textAlign=align;
  c.fillStyle=col;c.shadowColor='#041327';c.shadowBlur=6;c.shadowOffsetY=2;c.fillText(str,x,y,limit);c.restore()
 }
 const mark=cinema.clip.marks.filter(e=>t>=e.time&&t-e.time<1550).at(-1);
 if(f.scope&&f.hp)drawSight(c,w,h,f.optic??1,f.power??4.7,1,true);
 if(f.hp&&(!f.scope||f.hit>0)){
  c.translate(x,y);
  if(f.hit>0)c.rotate(pi/4);
  c.fillStyle=f.hit>0?'#ffde5c':'#96fff7';
  for(let i=0;i<4;i++){c.rotate(pi/2);c.fillRect(-1,5,2,f.hit>0?12:6)}
  c.fillRect(-1.1,-1.1,2.2,2.2);c.setTransform(scale*(exporting?1:S),0,0,scale*(exporting?1:S),0,0)
 }
 const y0=exporting?(tall?104:59):tall?174:125;
 c.fillStyle='#07172ae6';c.fillRect(x-135,y0-33,270,47);
 say(mapNames[cinema.clip.map]+'    /    '+guns[f.g].name,x,y0,22,cyan);
 if(exporting){
  say('HALO BREAK    07',32,tall?47:51,22,lemon,'left');
  say('精彩回放',w-32,tall?46:51,21,'#fff','right');
  const yy=h-(tall?121:50);
  c.fillStyle='#09182ccc';c.fillRect(24,yy-41,w-48,69);
  say(suits[honours.data.stats.suit].name+'　/　'+honours.data.band,46,yy+4,tall?21:25,'#f0fbff','left',w*.59);
  say('击破 '+f.kills+'    生命 '+f.hp,w-46,yy+4,tall?20:24,cyan,'right',w*.34);
  c.fillStyle=cyan;c.fillRect(24,yy+24,(w-48)*cinema.cursor/cinema.clip.duration,4)
 }
 if(mark){
  const line=mark.down?'重新部署':mark.chain>=2?mark.chain+' 连破':mark.head?'精准击破':mark.edge?'近战击破':'击破确认';
  say(line,x,y+h*.206,tall?38:32,mark.down?'#ff977d':lemon)
 }else if(!f.hp)say('等待重新部署',x,y+32,22);
 if(!exporting&&!tall)say(f.kills+' 击破    /    '+f.hp+' 生命',w-42,h-162,18,'#eefaff','right');
 c.restore()
}
function recordVideo(f,t){
 const {out,ctx:c}=cinema.recording;
 const w=out.width,h=out.height;
 const scale=Math.max(w/canvas.width,h/canvas.height);
 const dx=w/scale,dy=h/scale;
 c.drawImage(canvas,(canvas.width-dx)*.5,(canvas.height-dy)*.5,dx,dy,0,0,w,h);
 const overlay=cinema.recording.hud;
 replayHud(overlay.getContext('2d'),w,h,f,t,true);c.drawImage(overlay,0,0)
}
function releaseTracks(rec){
 if(rec.dest&&master)try{master.disconnect(rec.dest)}catch{}
 for(const t of rec.stream?.getTracks()||[])t.stop()
}
function stopRecording(cancel=false){
 const rec=cinema.recording;if(!rec)return;
 rec.cancelled=cancel;cinema.recording=null;
 if(rec.encoder.state!=='inactive'){try{rec.encoder.requestData()}catch{}rec.encoder.stop()}
 else releaseTracks(rec);
 for(const el of ['orient','scrub','slowFilm','toggleFilm','encodeFilm'])$(el).disabled=false;
 $('encodeFilm').textContent='保存视频';
 $('recordHint').textContent=cancel?'已取消录制':'正在保存到本机…'
}
function startCanvasEncoder(rec){
  unlockAudio();
  if(ac)bus();
  if(ac&&master&&!muted&&Number($('volume').value)){
   rec.dest=ac.createMediaStreamDestination();
   master.connect(rec.dest);
   for(let t of rec.dest.stream.getAudioTracks())rec.stream.addTrack(t)
  }
  // Browser-available encoders vary by OS. Capability tests may pass even if
  // a hardware encoder cannot start, so try a software WebM fallback, too.
  for(let mimeType of ['video/mp4;codecs=avc1.42E01F,mp4a.40.2','video/webm;codecs=vp8,opus','video/webm','video/mp4']){
   try{
    if(!MediaRecorder.isTypeSupported(mimeType))continue;
    const encoder=new MediaRecorder(rec.stream,{mimeType,videoBitsPerSecond:4600000});
    encoder.start(500);rec.encoder=encoder;rec.format=mimeType.split(';')[0];break
   }catch{}
  }
  if(!rec.encoder)throw Error('capture');
}
function captureReplay(){
 if(!cinema.playing||cinema.recording)return;
 const rec={data:[],out:document.createElement('canvas'),hud:document.createElement('canvas')};
 try{
  const tall=$('orient').value==='tall';
  rec.out.width=rec.hud.width=tall?720:1280;rec.out.height=rec.hud.height=tall?1280:720;
  rec.ctx=rec.out.getContext('2d',{alpha:false});rec.stream=rec.out.captureStream(30);
  startCanvasEncoder(rec);
  const filename='星环截击-'+suits[honours.data.stats.suit].name+'-'+(tall?'竖版':'横版')+'.'+rec.format.split('/')[1];
  const media=rec.encoder;
  media.ondataavailable=e=>{if(e.data.size)rec.data.push(e.data)};
  media.onerror=()=>{if(cinema.recording===rec)stopRecording(true);$('recordHint').textContent='编码不可用，请尝试切换浏览器。'};
  media.onstop=()=>{
   releaseTracks(rec);if(rec.cancelled)return;
   const file=new Blob(rec.data,{type:media.mimeType||rec.format});
   if(file.size<4096){$('recordHint').textContent='视频未能保存，可再试一次。';return}
   sendDownload(file,filename);
   $('recordHint').textContent='视频已生成　/　'+rec.format.split('/')[1].toUpperCase()+'　'+(file.size/1048576).toFixed(1)+' MB'
  };
  cinema.recording=rec;seekReel(0);cinema.paused=false;updateMusic();$('toggleFilm').textContent='暂停';
  for(const el of ['orient','scrub','slowFilm','toggleFilm','encodeFilm'])$(el).disabled=true;
  $('encodeFilm').textContent='正在录制';
  $('recordHint').textContent='请保持页面可见，放完即保存。返回结算会取消录制。'
 }catch{
  releaseTracks(rec);$('recordHint').textContent='此浏览器暂时无法导出，可使用回放和战绩图。'
 }
}
$('watch').onclick=playReel;
$('closeFilm').onclick=()=>endReplay();
$('encodeFilm').onclick=captureReplay;
$('scrub').oninput=e=>{if(cinema.playing&&!cinema.recording)seekReel(+e.target.value)};
$('toggleFilm').onclick=()=>{
 const v=cinema;if(!v.playing||v.recording)return;
 if(v.cursor>=v.clip.duration){seekReel(0);v.paused=false}
 else v.paused=!v.paused;
 $('toggleFilm').textContent=v.paused?'继续':'暂停';updateMusic()
};
$('slowFilm').onclick=()=>{
 cinema.speed=cinema.speed===1?.5:1;$('slowFilm').textContent=cinema.speed===1?'慢放 ×0.5':'正常 ×1'
};
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&cinema.playing){
  if(cinema.recording)stopRecording(true);
  cinema.paused=true;$('toggleFilm').textContent='继续'
 }
});
