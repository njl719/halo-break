// Results and the public rehearsal share a camera, a timeline, and a cast.
// A rehearsal is isolated from all room, ranking and progression methods.
const previewURL=k=>location.origin+'/#victory='+suits[k].key.toLowerCase();
function trackAllowed(){
 return !muted&&musicOn&&Number($('volume').value)>0&&!document.hidden&&!honours.held;
}
function cutDanceTrack(){
 const h=honours;
 if(!h.source)return;
 const src=h.source,level=h.level,now=ac.currentTime;
 h.source=h.level=null;
 level.gain.cancelScheduledValues(now);
 // The device can take a few frames to open on the very first tap. If
 // skipped before the first audio quantum, never let a queued cue sound.
 if(ac.state!=='running'||now<=h.audioEpoch){
  level.gain.setValueAtTime(0,now);src.onended=null;
  src.disconnect();level.disconnect();
  try{src.stop()}catch{}
  return
 }
 level.gain.setTargetAtTime(0,now,.009);
 src.onended=()=>{src.disconnect();level.disconnect()};
 try{src.stop(now+.05)}catch{src.disconnect();level.disconnect()}
}
function syncDanceTrack(){
 const h=honours,buffer=library['pocket-disco'];
 if(!h.running||!trackAllowed()){cutDanceTrack();return}
 if(!buffer||h.source||!ac||ac.state!=='running'||h.t>buffer.duration-.08)return;
 const src=h.source=ac.createBufferSource(),level=h.level=ac.createGain();
 src.buffer=buffer;
 level.gain.setValueAtTime(0,ac.currentTime);level.gain.linearRampToValueAtTime(.89,ac.currentTime+.016);
 src.connect(level).connect(bus());src.start(ac.currentTime,h.t);
 h.audioEpoch=ac.currentTime-h.t;h.epoch=performance.now()-1000*h.t;h.waitAudio=false;
 src.onended=()=>{
  src.disconnect();level.disconnect();
  if(h.source!==src)return;
  h.source=h.level=null;
  if(h.running&&!h.held)endPerformance(false)
 }
}
function danceLabels(){
 const h=honours;
 $('stageControls').hidden=!h.data?.artist;
 $('stageTap').hidden=h.running||!h.preview&&!h.data?.won;
 $('stageTap').setAttribute('aria-label','播放'+suits[h.star.index].name+'的胜利秀');
 const k=h.data?.artist,canRecord=!!(canvas.captureStream&&window.MediaRecorder&&(h.preview||h.data?.won));
 const playing=h.running,on=musicOn&&!muted&&Number($('volume').value)>0;
 const button=$('danceToggle');
 button.textContent=playing?'跳过演出':!h.data.won&&!h.preview?'看冠军秀':h.ready?(k===6?'播放胜利舞':'播放胜利秀'):'再看一次';
 button.setAttribute('aria-pressed',String(playing));
 $('danceSong').textContent=on?'音乐开':muted?'已静音':Number($('volume').value)?'音乐关':'音量为零';
 $('danceSong').setAttribute('aria-pressed',String(on));
 $('danceSong').title=on?'关闭音乐，保留游戏音效':'播放胜利音乐';
 $('filmDance').hidden=!canRecord;
 $('honours').classList.toggle('preview',h.preview)
}
function replaceArtist(k){
 const h=honours;
 if(h.star?.index===k)return;
 retireRig(h.star);
 h.star=rig(k,podium().scene,true)
}
function endPerformance(cancel=true){
 const h=honours;
 if(h.video)endDanceMovie(cancel);
 cutDanceTrack();
 h.running=false;h.held=false;h.t=SHOW_LENGTH;
 if(h.open&&h.data){
  if(!h.preview&&!h.data.won&&h.star){
   if(h.star.gloves||h.star.laugh){retireRig(h.star);h.star=null}
   replaceArtist(h.data.stats.suit)
  }
  danceLabels()
 }
 updateMusic()
}
function startPerformance(){
 const h=honours;
 if(!h.open||!h.data.artist||cinema.playing||booth.open)return;
 if(document.activeElement===$('stageTap'))$('danceToggle').focus({preventScroll:true});
 cutDanceTrack();replaceArtist(h.data.artist);
 h.t=0;h.ready=false;h.running=true;h.held=document.hidden;
 h.epoch=performance.now();h.waitAudio=trackAllowed()&&(!library['pocket-disco']||ac?.state!=='running');
 if(trackAllowed())prepareDanceCue();
 danceLabels();updateMusic();syncDanceTrack()
}
function hideHonours(resetHash=true){
 const h=honours,individual=h.data?.solo;
 if(booth.open&&booth.fromRound)closeShowcase();
 if(cinema.playing)endReplay(false);
 if(h.preview&&resetHash&&new URLSearchParams(location.hash.slice(1)).has('victory'))history.replaceState(null,'',location.pathname+location.search);
 h.open=false;h.preview=false;h.ready=false;
 endPerformance();
 retireRig(h.star);
 h.data=h.star=null;h.capture=false;$('honours').hidden=true;
 if(individual){
  state='over';$('lobby').hidden=true;$('backdrop').hidden=false;$('soloEncore').focus({preventScroll:true})
 }else if(!net?.playing)$('lobby').hidden=false;
 updateMusic()
}
function showPreview(k,play=true){
 if(net||!kit||state!=='menu'||!looks.includes(k))return;
 willPlay=false;
 if(booth.open)closeShowcase();
 if(honours.open)hideHonours(false);
 if(play)unlockAudio();
 const role=suits[k];
 const h=honours;
 Object.assign(h,{preview:true,open:true,t:0,ready:true,running:false,held:false,
  data:{artist:k,won:false,stats:{suit:k}}});
 replaceArtist(k);
 $('lobby').hidden=true;$('honours').hidden=false;
 $('equipPreview').textContent='使用'+role.name;
 $('backToRoom').textContent='‹　大厅';
 $('scoreSummary').textContent=role.name+'　胜利秀预览　'+encoreTitles[k];
 if(location.hash!=='#victory='+role.key.toLowerCase())history.replaceState(null,'',previewURL(k));
 if(play)startPerformance();else{danceLabels();updateMusic()}
 $('danceToggle').focus({preventScroll:true})
}
function showHonours(data,initial){
 if(!data||net?.playing||!net&&!data.solo)return;
 if(data.solo){state='menu';$('backdrop').hidden=true}
 const h=honours;
 if(h.open)hideHonours();
 Object.assign(h,{open:true,preview:false,running:false,held:false,data,t:SHOW_LENGTH,ready:!data.won});
 replaceArtist(data.stats.suit);
 $('lobby').hidden=true;$('honours').hidden=false;
 $('scoreSummary').textContent=data.headline+'　'+data.band+'　'+data.stats.kills+(data.solo?' 击落':' 击破');
 $('backToRoom').textContent=data.solo?'‹　挑战成绩':'‹　返回房间';
 $('allScores').hidden=!!data.solo;
 $('again').textContent=hostNow()?'再来一局':'准备下一局';
 $('watch').hidden=!net?.reel?.chosen;
 $('matchPhoto').hidden=!net||matchResults(net).length<2;
 if(initial&&data.won)startPerformance();
 else{danceLabels();updateMusic()}
}
$('encoreDemo').onclick=()=>{if(booth.open&&!booth.lineup&&!booth.film)showPreview(booth.index)};
$('previewNext').onclick=()=>showPreview(looks[(looks.indexOf(honours.star.index)+1)%looks.length]);
$('shareDance').onclick=()=>copyValue(previewURL(honours.star.index),'已复制胜利秀链接');
$('equipPreview').onclick=()=>{
 const k=honours.star.index;if(!honours.preview)return;
 hideHonours();pickSuit(k);tell('已选择'+(suits[k].outfit||suits[k].name))
};
$('backToRoom').onclick=()=>hideHonours();
$('stageTap').onclick=()=>{if(!honours.running&&honours.open&&!honours.video){unlockAudio();startPerformance()}};
$('danceToggle').onclick=()=>{
 if(honours.video)return;
 unlockAudio();
 if(honours.running)endPerformance();else startPerformance()
};
$('danceSong').onclick=()=>{
 if(muted||!Number($('volume').value)){tell('全局已静音，请在「操作与声音」中调整');return}
 unlockAudio();musicOn=!musicOn;save('music',+musicOn);updateSettings();
 if(musicOn)prepareDanceCue();
 syncDanceTrack();danceLabels();
 if(musicOn&&!honours.running)startPerformance()
};
document.addEventListener('visibilitychange',()=>{
 const h=honours;
 if(!h.open||!h.running)return;
 if(document.hidden){
  if(h.video){endPerformance();return}
  h.held=true;cutDanceTrack()
 }else if(h.held){
  h.held=false;h.epoch=performance.now()-1000*h.t;syncDanceTrack()
 }
});
addEventListener('keydown',e=>{
 if(booth.open||!honours.open||e.code!=='Escape'||document.querySelector('dialog[open]'))return;
 if(cinema.playing)endReplay();
 else if(honours.video||honours.running)endPerformance();
 else hideHonours()
});

let awardStudio;
function podium(){
 if(awardStudio)return awardStudio;
 if(!booth.stage)setupBooth();
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(29,1,.025,54);
 studio(scene);
 const plinth=booth.plinth.clone();
 plinth.position.set(0,0,0);plinth.rotation.set(0,0,0);scene.add(plinth);
 // One backdrop pass, independent of the map and its post-match edits.
 const studioBackdrop=new T.Scene(), lens=new T.Camera();
 const glow=new T.ShaderMaterial({
  depthWrite:false,depthTest:false,
  uniforms:{anchor:{value:new T.Vector2()},basis:{value:new T.Vector2()},spark:{value:0},clock:{value:0},warm:{value:1}},
  vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`
  varying vec2 v;
  uniform vec2 anchor,basis;
  uniform float spark,clock,warm;
  void main(){
   vec2 p=(v-anchor)*basis;
   float d=length(p),ang=atan(p.y,p.x);
   vec3 dark=vec3(.023,.053,.128),cyan=vec3(.07,.87,.81),gold=vec3(1.,.785,.264);
   vec3 ink=mix(cyan,gold,warm);
   float spot=(1.-smoothstep(.36,1.94,d));
   float grid=abs(fract(7.*p.x-2.7*p.y)-.5);
   vec3 c=dark+vec3(.026,.064,.1)*smoothstep(.2,.97,v.y);
   c+=vec3(.013,.02,.042)*smoothstep(.487,.5,grid);
   c+=spot*vec3(.03,.13,.214)+spot*vec3(.09,.012,.12)*sin(ang*2.+.3);
   float light=max(0.,1.-abs(d-.946)*1.8);
   c+=light*light*vec3(.016,.099,.128)*(.86+.28*spark);
   float rays=step(.78,fract(ang*2.547+.008*clock));
   c+=vec3(.022,.042,.062)*rays*smoothstep(.6,1.17,d)*(1.-smoothstep(1.2,2.18,d));
   float gap=step(.06,fract(ang*.63662-.058*clock+.48));
   float line=1.-smoothstep(.003,.009,abs(d-.937));
   c+=line*gap*mix(cyan,ink,.75)*.86;
   float edge=1.-smoothstep(.001,.004,abs(d-1.106));
   c+=edge*vec3(.15,.41,.53);
   float disc=1.-smoothstep(.0,.011,d-.893);
   c=mix(c,vec3(.028,.108,.193)+vec3(.076,.116,.135)*d*d+.021*step(.63,fract(d*36.)),disc*.9);
   float arc=step(.55,fract(ang*.477465+.042*clock+.03));
   c+=ink*arc*(1.-smoothstep(.009,.015,abs(d-.97)))*(.59+.2*spark);
   float dots=step(.85,fract(ang*20.372+.2*clock))*step(.996,d)*step(d,1.042);
   c+=dots*vec3(.165,.43,.46);
   float floorLight=smoothstep(-1.16,-.48,p.y);
   c*=.38+.62*floorLight;
   gl_FragColor=vec4(c,1.);
  }`
 });
 const backdrop=new T.Mesh(new T.PlaneGeometry(2,2),glow);
 backdrop.frustumCulled=false;studioBackdrop.add(backdrop);
 const footlights=group(scene);
 for(const s of [-1,1]){
  for(let j=0;j<12;j++){
   const x=s*(1.19+.093*j);
   box(footlights,0x264761,x,-.122,-.495,.081,.024,.049,true)
  }
 }
 bake(footlights);
 const meter=new T.InstancedMesh(cube,glintInk,24);
 meter.frustumCulled=false;scene.add(meter);
 const light=new T.PointLight(0xffc870,1.27,4);
 light.position.set(-1.49,1.86,1.019);scene.add(light);
 awardStudio={scene,camera,plinth,glow,studioBackdrop,lens,meter,light,footlights};
 return awardStudio
}
function stageFrame(w,h,actor,q,t,quiet,dancing,filming){
 const {scene,camera,plinth,glow,studioBackdrop,lens,meter,light,footlights}=podium(),k=actor.index;
 const portrait=w<=h,extra=honours.preview;
 const base=({4:3.85,5:3.91,6:3.51,7:3.94,8:4.36,9:4.36})[k];
 const fit=filming?.898:portrait?(extra?.771:.603):1;
 const zSize=Math.max(base/fit,(k>=8?2.89:k===4?2.51:2.49)*h/w*(portrait?1:2));
 const target=filming?.462:portrait?(extra?.453:.395):.47;
 const x=portrait?.5:.722;
 const y=(k>=8?1.17:k===7?1.157:1.025)+(quiet?0:.09*q.jump);
 const baseDist=zSize/(2*Math.tan(14.5*pi/180));
 const zoom=quiet||!dancing?1:1+.036*(1-beat(t,0,.55))-.033*q.end+.015*q.jump;
 const dist=baseDist*zoom;
 camera.position.set(0,y+.644,dist);camera.lookAt(0,y,0);
 camera.setViewOffset(w,h,(.5-x)*w,(target-.5)*-h,w,h);
 const uniforms=glow.uniforms,diam=Math.min(h*(filming?.597:portrait?(extra?.53:.459):.73),w*(portrait?.92:.468));
 uniforms.anchor.value.set(x,1-target+.02);
 uniforms.basis.value.set(2*w/diam,2*h/diam);
 const flash=quiet||!dancing?0:.82*q.pump+.13*q.accent;
 uniforms.clock.value=quiet?0:t;uniforms.spark.value=flash;uniforms.warm.value=+(honours.preview||honours.data.won);
 plinth.rotation.y=quiet?0:t*.143;plinth.position.y=-.013;
 light.intensity=1.2+flash*.47;
 const active=dancing&&!quiet;
 footlights.visible=meter.visible=!portrait&&w/h>1.41;
 meter.scale.x=footlights.scale.x=Math.min(1,zSize*(w/h)*.112);
 for(let i=0;i<24;i++){
  const j=i%12,s=i<12?-1:1;
  const height=.034+(.036+(active?.115:.039))*(1.26+.48*Math.sin(j*21.4+t*9*s))*(.7+.59*Math.cos(j*.526-3.7*t))*(active?.78+flash:.65);
  accentFrame.position.set(s*(1.19+j*.093),-.094+height*.5,-.49);
  accentFrame.rotation.set(0,0,0);accentFrame.scale.set(.061,height,.048);
  accentFrame.updateMatrix();meter.setMatrixAt(i,accentFrame.matrix);
  meter.setColorAt(i,accentTint.setHex(j<4?0xffd667:j<9?0x4de2d9:0x388ab0))
 }
 meter.instanceMatrix.needsUpdate=meter.instanceColor.needsUpdate=true;
 gpu.clear();gpu.render(studioBackdrop,lens);gpu.clearDepth();gpu.render(scene,camera)
}

function drawMedal(c,w,h,t,record=false){
 const game=honours,d=game.data,k=game.star.index,who=suits[k].outfit||suits[k].name;
 const portrait=w<=h,demo=game.preview,show=game.running;
 const won=d.won||demo,quiet=directional.steady,other=!won&&show;
 const role=suits[k],title=encoreTitles[k],tag=won?'#ffe370':'#7ff6ed';
 const U=portrait?Math.min(w/420,h/786):Math.min(w/1220,h/753);
 const scale=(p,min=10)=>Math.max(min,U*p);
 const left=.047*w,center=portrait?.5*w:.722*w;
 const headline=demo?who:d.headline;
 const limit=portrait?w*.9:w*.447;
 const actions=d.stats;
 const counts=[actions.kills,actions.deaths,d.solo?actions.accuracy+'%':actions.damage];
 const names=[d.solo?'击落':'击破','阵亡',d.solo?'命中率':'伤害'];
 const type=' "Microsoft YaHei UI","Microsoft YaHei","PingFang SC",Arial,sans-serif';
 function say(text,x,y,px,ink='#fff',weight=800,alignment='left',maxWidth=limit,italic=false){
  c.fillStyle=ink;c.font=(italic?'italic ':'')+weight+' '+px+'px'+type;
  c.textAlign=alignment;c.textBaseline='middle';c.fillText(text,x,y,maxWidth)
 }
 function spark(x,y,r,twist,color){
  c.save();c.translate(x,y);c.rotate(twist);c.fillStyle=color;
  c.beginPath();
  for(let i=0;i<8;i++){
   const d=r*(i%2?.264:1);c.lineTo(Math.cos(pi*i/4)*d,Math.sin(pi*i/4)*d)
  }
  c.closePath();c.fill();c.restore()
 }
 c.save();
 if((show||d.tied)&&!quiet){
  if(t<2.2)celebrate(c,w,h,t,won);
  if(k===6&&t>8.23)heartGlints(c,w,h,t,record);
  if(show&&t>8.38&&won)celebrate(c,w,h,t-8.38,true)
 }
 // Reserve the full central column for the 3D actor, including wide poses.
 const radius=Math.min(w*(portrait?.407:.218),h*(portrait?.199:.332));
 if(won||other){
  for(let j=0;j<8;j++){
   const a=(j%2?1:-1)*(.42+.203*(j>>1));
   const x=center+Math.sin(a*1.72)*radius*.99;
   const y=h*(portrait?(record?.454:demo?.431:.379):.462)-Math.cos(a*1.72)*radius*.96;
   const size=scale(7+3.3*Math.sin(9.51*j+(show&&!quiet?t*6:0)),3.8);
   spark(x,y,size,.19+.157*j,j%3?'#ffd86a':'#9cfff3')
  }
 }
 const quote=encoreLines[k];
 const finish=demo||d.won||other;
 const ready=game.ready&&demo;
 if(record){
  say('星环截击    /    VICTORY',w*.5,h*.069,26,'#95f5ec',900,'center',w*.84);
  say((demo?who:d.headline)+'   /   '+(demo?title:who),w*.5,h*.138,46,tag,900,'center',w*.9,true);
  say(t>7.98?quote:(demo?dossiers[k][1]:title),w*.5,h*.833,43,'#fff6e0',900,'center',w*.89);
  say(demo?'POCKET DISCO   /   胜利秀':d.band+'    '+actions.kills+(d.solo?' 击落':' 击破'),w*.5,h*.891,27,'#9ffbf0',700,'center',w*.88);
  c.fillStyle=tag;c.fillRect(w*.17,h*.926,.66*w*clamp(t/SHOW_LENGTH),5);
  c.restore();return
 }
 if(!portrait){
  const middle=demo?.334:.303;
  c.fillStyle=tag;c.fillRect(left,h*(middle-.151),scale(24),scale(4,3));
  say(demo?'胜利秀   /   '+role.key:(d.mvp?'MVP   /   ':'')+d.teamSize,left+scale(38,25),h*(middle-.15),scale(20,12),'#95f7e6',700);
  const sz=scale(demo?101:87,33);
  say(headline,left,h*middle,sz,tag,900,'left',limit,true);
  say(demo?title:d.band,left,h*(middle+.114),scale(demo?39:31,15),'#fff');
  if(demo){
   const label=t>7.96&&!ready?'“'+quote+'”':ready?'点击'+role.name+'，一起庆祝。':'“'+dossiers[k][1]+'”';
   say(label,left,h*.565,scale(24,13),'#def5ff',700);
   say('POCKET DISCO     /     00:10',left,h*.683,scale(16,11),'#91b9d4',800)
  }else{
   say(d.recap,left,h*.481,scale(18,11),'#b7d3eb',600);
   say(d.line,left,h*.543,scale(23,11.5),tag);
   const step=Math.min(.129*w,scale(163,81));
   names.forEach((name,i)=>{
    const col=left+step*i;
    say(name,col,h*.644,scale(17,11),'#c3dfec');
    say(String(counts[i]),col,h*.699,scale(43,21),'white',900,'left',step*.887)
   });
   const r=rankAt(d.award.profile.xp);
   say('Lv.'+r.level+'  '+r.name+'     +'+d.award.gain+' XP'+(d.award.cleared?'    每日完成':''),left,h*.778,scale(18,11),'#94fbe9');
   say(d.award.fresh.length?'新称号　'+d.award.fresh.join(' / '):'称号　'+(profile.title||r.name),left,h*.824,scale(17,10.5),'#d3e5f5')
  }
 }else{
  say(demo?'胜利秀  /  '+role.key:d.teamSize,left,.096*h,scale(13,10),'#8be9e0');
  say(headline,left,h*.151,scale(demo?46:37,24),tag,900,'left',w*.45,true);
  say(demo?title:d.band,w-left,h*.155,scale(demo?23:18,12),'#fff',900,'right',w*.445);
  if(!demo){
   say(d.recap,left,h*.667,scale(15,11),'#cde3f2',650);
   const step=w*.298;
   names.forEach((name,i)=>{
    const x=left+step*i;
    say(name,x,h*.709,scale(14,11),'#b3d9ed');
    say(String(counts[i]),x+scale(39,30),h*.708,scale(26,17),'#fff',900,'left',step*.578)
   });
   const r=rankAt(d.award.profile.xp);
   const badge=d.award.fresh[0]?'新称号　'+d.award.fresh[0]:d.award.cleared?'每日完成':d.line;
   say('Lv.'+r.level+'   +'+d.award.gain+' XP',left,h*.776,scale(15,11),'#88efe2',800,'left',w*.28);
   say(badge,w-left,h*.776,scale(15,11),tag,700,'right',w*.587);
  }
 }
 const desc=other?d.artistName+'  /  '+who:demo?(ready?'轻点'+role.name+'，一起庆祝':t>7.97?'“'+quote+'”':'“'+dossiers[k][1]+'”'):finish&&t>=7.97?'“'+quote+'”':(d.mvp?'MVP   /   ':'')+who+(finish?'   /   '+title:'');
 const captionY=h*(portrait?(demo?.755:.606):demo?.865:.824);
 if(!demo){
  const size=scale(portrait?16:18,12),half=Math.min((.76+desc.length*.58)*size,w*(portrait?.44:.211));
  c.fillStyle='#07182df7';c.beginPath();c.moveTo(center-half-size*.48,captionY+size*.781);
  c.lineTo(center-half,captionY-size*.79);c.lineTo(center+half+size*.48,captionY-size*.79);
  c.lineTo(center+half,captionY+size*.781);c.fill();
  c.fillStyle=tag;c.fillRect(center-half+size*.64,captionY+size*.742,2*half-size*1.28,1.55)
 }
 if(!demo||portrait)say(desc,center,captionY,scale(portrait&&demo?22:portrait?16:18,12),finish?'#fff2cc':'#f3f6fa',800,'center',w*(portrait?.88:.42));
 if(portrait&&demo)say('POCKET DISCO    /    00:10',center,h*.794,scale(13,10),'#add1e0',700,'center');
 if(show){
  const width=Math.min(.412*w,scale(267,90)),y=h*(portrait?(demo?.818:.64):.865);
  c.fillStyle='#28506a';c.fillRect(center-width/2,y,width,3);
  c.fillStyle=tag;c.fillRect(center-width/2,y,width*clamp(t/SHOW_LENGTH),3)
 }
 c.restore()
}

function renderHonours(dt){
 const h=honours,now=performance.now();
 if(h.running&&!h.held&&h.waitAudio&&trackAllowed()&&now-h.epoch<850)syncDanceTrack();
 else if(h.running&&!h.held){
  if(h.waitAudio)h.epoch=now;
  h.waitAudio=false;h.t=Math.min(SHOW_LENGTH,Math.max(h.t,h.source&&ac?.state==='running'?ac.currentTime-h.audioEpoch:(now-h.epoch)/1000));
  if(h.t>=SHOW_LENGTH)endPerformance(false);
  else syncDanceTrack()
 }
 const recording=h.video;
 const quiet=directional.steady;
 const dancing=h.preview||h.data.won||h.running;
 const stamp=h.ready&&h.preview?1.44:h.t;
 const q=stagePose(h.star,stamp,dt,dancing,quiet);
 const time=h.running?h.t:quiet?0:Math.max(.05,stamp);
 stageFrame(recording?720:W,recording?1280:H,h.star,q,time,quiet,dancing,!!recording);
 if(recording){
  recording.ctx.drawImage(canvas,0,0,720,1280);
  drawMedal(recording.ctx,720,1280,h.t,true);
  const left=Math.ceil(SHOW_LENGTH-h.t);
  if(left!==recording.left){recording.left=left;$('stageStatus').textContent='正在保存竖屏短片　'+left+' 秒'}
  return
 }
 ctx.clearRect(0,0,W,H);drawMedal(ctx,W,H,h.t);
 if(h.capture){
  h.capture=false;
  const photo=document.createElement('canvas');
  photo.width=fx.width;photo.height=fx.height;
  const dc=photo.getContext('2d');
  dc.drawImage(canvas,0,0,photo.width,photo.height);dc.drawImage(fx,0,0);
  photo.toBlob(blob=>sendDownload(blob,'星环截击-'+suits[h.data.stats.suit].name+'-'+h.data.headline+'.png'),'image/png')
 }
}
function endDanceMovie(cancel){
 const h=honours,rec=h.video;if(!rec)return;
 h.video=null;rec.cancelled=cancel;
 if(rec.encoder&&rec.encoder.state!=='inactive'){
  try{rec.encoder.stop()}catch{releaseTracks(rec)}
 }else releaseTracks(rec);
 rec.out.remove();$('stageRecord').hidden=true;
 document.body.classList.remove('filming');resize()
}
async function takeDanceMovie(){
 const h=honours;
 if(!h.open||h.video||h.busy||!h.data.artist||document.hidden||cinema.playing||booth.open)return;
 const identity=h.data;unlockAudio();h.busy=true;$('filmDance').disabled=true;$('filmDance').textContent='准备中';
 // Wait for the short clip to decode before committing a recording.
 if(trackAllowed()){
  prepareDanceCue();
  for(let n=0;n<52&&h.open&&identity===h.data&&!library['pocket-disco'];n++)await new Promise(resolve=>setTimeout(resolve,90));
 }
 h.busy=false;$('filmDance').disabled=false;$('filmDance').textContent='存短片';
 if(!h.open||identity!==h.data||document.hidden||cinema.playing||booth.open)return;
 if(trackAllowed()&&!library['pocket-disco']){tell('舞曲还没加载好，稍后再试');return}
 const rec={out:document.createElement('canvas'),data:[]};
 const name='星环截击-'+suits[identity.artist].name+'-'+encoreTitles[identity.artist];
 try{
  endPerformance();h.video=rec;
  rec.out.width=720;rec.out.height=1280;rec.out.id='stageMovie';
  rec.ctx=rec.out.getContext('2d',{alpha:false});
  document.body.classList.add('filming');$('stageRecord').hidden=false;
  $('honours').insertBefore(rec.out,$('stageRecord'));$('dropTake').focus();
  gpu.setPixelRatio(1);gpu.setSize(720,1280,false);
  h.t=0;h.ready=false;renderHonours(0);
  rec.stream=rec.out.captureStream(30);
  startCanvasEncoder(rec);
  const media=rec.encoder;
  media.ondataavailable=e=>{if(e.data.size)rec.data.push(e.data)};
  media.onerror=()=>{if(h.video===rec)endPerformance();tell('无法编码视频，请尝试其他浏览器')};
  media.onstop=()=>{
   releaseTracks(rec);
   if(rec.cancelled)return;
   const blob=new Blob(rec.data,{type:media.mimeType||rec.format});
   if(blob.size<4096){tell('视频不完整，请重试');return}
   sendDownload(blob,name+'.'+rec.format.split('/')[1]);tell('竖屏胜利秀已保存')
  };
  startPerformance()
 }catch{endPerformance();tell('当前浏览器不支持保存短片')}
}
$('filmDance').onclick=takeDanceMovie;
$('dropTake').onclick=()=>{endPerformance();tell('已取消录制')};
canvas.addEventListener('webglcontextlost',()=>{
 if(cinema.recording)stopRecording(true);
 if(honours.open)endPerformance();
 release();if(document.pointerLockElement===canvas)document.exitPointerLock()
});

// Only the celebratory accents are screen-space. Limbs and the heart token
// are part of the character mesh, also in vertical video and photographs.
function heartGlints(c,w,h,t,film){
 const portrait=w<=h,ax=w*(portrait?.5:.722);
 const r=Math.min(h*(portrait?(film?.48:honours.preview?.388:.316):.54),w*(portrait?.76:.35));
 const y0=h*(portrait?(film?.47:honours.preview?.46:.394):.465);
 for(let i=0;i<12;i++){
  const u=(t-8.23-i*.082)/.789;
  if(u<0||u>1)continue;
  const sign=i%2?1:-1;
  c.save();
  c.translate(ax+r*sign*(.13+.37*u+(i%3)*.053),y0-r*(.38*u+.093*Math.sin(6.2*u+i)-.092));
  c.rotate(.4*sign*Math.sin(pi*u));
  const k=r*.044*Math.sin(pi*u)*(.74+.084*(i%4));c.scale(k,k);
  c.beginPath();c.moveTo(0,1);c.bezierCurveTo(-2,-.25,-.73,-1.42,0,-.57);c.bezierCurveTo(.75,-1.45,2,-.24,0,1);
  c.fillStyle=['#ff7796','#ffc0ad','#ffe289'][i%3];c.fill();c.restore()
 }
}
