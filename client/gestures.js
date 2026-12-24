// One performance per visible actor, independent of the render frame rate.
const taps=new Map();
const performances={
 4:['捧腹大笑',5.04],5:['红绫翻身',1.66],6:['摇尾打招呼',1.84],7:['震地一跳',1.73],
 8:['单车翘头',1.88],9:['谁骑谁？',4.57]
};
function syncActLabel(){
 const id=booth.index;
 if(!booth.open||booth.lineup||!id)return;
 const act=taps.get(booth.actor);
 const quips={4:'我没哭，我是笑的！',5:'再转一圈！',6:'尾巴先替我打个招呼。',7:'这回够轻了吧？',8:'少一个轮子也不迟到！',9:'朕的坐骑，怎么骑朕头上了？'};
 $('quip').textContent='“'+(act?quips[id]:dossiers[id][1])+'”';
 $('tapAction').textContent=act?(id===9?'换回来':'收起动作'):performances[id][0];
 $('tapAction').setAttribute('aria-pressed',String(!!act))
}
function stopGesture(actor){
 for(const [a,act] of taps){
  if(actor&&a!==actor)continue;
  if(act.voice){
   const now=ac.currentTime;
   act.volume.gain.setTargetAtTime(0,now,.009);
   act.voice.stop(now+.045)
  }
  if(act.dust){a.root.remove(act.dust);act.dust.dispose()}
  if(a.laugh)releaseLaugh(a);
  taps.delete(a)
 }
 syncActLabel()
}
function showHint(){
 $('dragHint').textContent=touchMode?'点角色互动，拖动旋转':'点角色互动　/　拖动旋转　/　滚轮缩放'
}
function skinControls(id){
 const present=booth.lineup?booth.lineup.some(s=>s.index>=8):id>=8;
 const toggle=$('skinToggle');
 toggle.hidden=!!booth.fromRound||!present;
 toggle.textContent=id===9?'换回单车':'玄冕雪骑';
 toggle.setAttribute('aria-label',id===9?'鹈骑换回单车':'鹈骑换装玄冕雪骑');
 $('tapAction').hidden=!!booth.lineup;
 if(!booth.fromRound){
  const portrait=$('casting').querySelector('[data-look="8"] canvas');
  const c=portrait.getContext('2d');
  c.clearRect(0,0,portrait.width,portrait.height);c.drawImage($('face'+(booth.courier||8)),0,0,portrait.width,portrait.height)
 }
 syncActLabel()
}
function visitLook(){
 if(booth.fromRound)return;
 if(booth.lineup){
  const next=booth.lineup.map(s=>s.index===8?9:s.index===9?8:s.index);
  if(booth.index>=8)booth.index=next.includes(9)?9:8;
  arrangeLineup(next)
 }else if(booth.index>=8)chooseActor(booth.index===9?8:9)
}
function actorTap(a){
 const act=taps.get(a);
 if(!act)return null;
 const now=performance.now();
 act.age=(now-act.start)/1000;
 if(act.release!=null){
  const u=clamp((now-act.release)/act.duration);
  act.weight=1-beat(u,0,1);
  if(act.dust)act.dust.visible=u<.45
 }
 if(act.weight<=0||act.age>=performances[a.index][1]){stopGesture(a);return null}
 return act
}
function releaseGesture(a,prior){
  if(prior.release!=null)return;
  if(a.index===9){
   if(prior.age<3.11){
    prior.start=performance.now()-1000*(4.4-Math.min(1.29,prior.age));prior.cue=3
   }
   return
  }
  prior.release=performance.now();
  prior.duration=a.index===4?477:a.index===5?358:268;
  prior.finishTurn=prior.age>.48;
  if(prior.voice)prior.volume.gain.setTargetAtTime(0,ac.currentTime,.051)
}
function playTap(a){
 if(!a||!a.show||!a.root.visible||document.hidden||state!=='menu')return;
 unlockAudio();
 if(a.preview&&a===booth.actor)runTrial(false);
 const prior=actorTap(a);
 if(prior)return releaseGesture(a,prior);
 const act={age:0,start:performance.now(),cue:0,weight:1};
 if(a.index===4){
  sample('swish',.36,.77)
 }
 taps.set(a,act);syncActLabel()
}
function laughAudio(act){
 if(act.release!=null||act.voice||!ac||ac.state!=='running'||!library.chuckle||muted||document.hidden)return;
 const offset=act.age-.23;
 if(offset>library.chuckle.duration-.04)return;
 const node=act.voice=ac.createBufferSource(),gain=act.volume=ac.createGain();
 node.buffer=library.chuckle;gain.gain.value=.63;
 node.connect(gain).connect(bus());node.start(ac.currentTime+Math.max(0,-offset),Math.max(0,offset))
}
function chime(freq,level=.046){
 tone(freq,freq*.997,.41,level,'sine');tone(freq*2.011,freq*2.003,.236,level*.32,'sine')
}
function performGesture(a,act,t){
 const {index,parts:m,chest,hips}=a;
 if(act)sparkle(a,act);
 if(index===4){
  if(act)laughAudio(act);
  laughPose(a,act);return
 }
 if(!act)return;
 const x=act.age,w=act.weight??1;
 const cue=(i,when,fn)=>{if(act.release==null&&x>=when&&act.cue===i){act.cue++;if(x<when+.42)fn()}};
 const pop=(start,end)=>Math.sin(pi*clamp((x-start)/(end-start)));
 if(index===5){
  const leap=w*pop(.182,1.033),prepare=w*bellCurve(x,.154,.09),land=w*bellCurve(x,1.059,.071);
  const turn=w*beat(x,.16,.991)+(act.finishTurn?1-w:0);
  hips.position.y+=.269*leap-.068*prepare-.089*land;
  hips.rotation.y=2*pi*turn-.146*prepare+.126*land;
  chest.rotation.x=.16*prepare-.149*leap+.124*land;
  m.pose.rotation.z+=.58*leap-.104*land;
  m.ribbon.rotation.z=-.211*leap+.144*land;
  for(const s of [-1,1]){
   m['leg'+s].rotation.x-=leap*(.52+s*.21);
   m['boot'+s].rotation.x+=leap*(.83+s*.27)
  }
  cue(0,.044,()=>sample('swish',.48,1.13));cue(1,.414,()=>sample('swish',.37,.88));
  cue(2,1.019,()=>chime(988))
 }else if(index===6){
  const u=w*(beat(x,0,.326)-beat(x,1.34,1.795));
  hips.position.y+=w*(.062*pop(.131,.546)+.038*pop(.64,1.011));
  chest.rotation.y=-.318*u;chest.rotation.z+=.086*u*Math.sin(11*x);
  m.head.rotation.y+=.453*u;m.head.rotation.z+=u*.23*Math.sin(x*6.43);
  m.pose.rotation.z+=u*(.258+.201*Math.sin(13.27*x));
  m.tail.rotation.z+=u*.462*Math.sin(13.27*x-.531);
  m.tail.rotation.y+=u*.257*Math.cos(9.61*x);
  cue(0,.12,()=>tone(520,851,.119,.059,'triangle'));cue(1,.344,()=>tone(738,1197,.128,.05,'triangle'))
 }else if(index===7){
  const hold=w*bellCurve(x,.209,.136),spring=w*pop(.269,.895),impact=w*bellCurve(x,.924,.065),wobble=w*bellCurve(x,1.093,.121);
  hips.position.y+=.35*spring-.086*hold-.092*impact;
  chest.rotation.x=.24*hold-.118*spring+.282*impact-.05*wobble;
  m.pose.rotation.z=.141*spring-.081*impact;
  m.head.rotation.x+=.137*hold-.077*spring+.241*impact;
  for(const s of [-1,1]){
   const bend=.72*hold+.37*(s+1)*spring+.79*impact;
   m['leg'+s].rotation.x=-bend;m['boot'+s].rotation.x=bend*1.58
  }
  cue(0,.034,()=>tone(81,140,.229,.138,'sine'));
  cue(1,.876,()=>{tone(125,35,.47,.39,'sine');sample('foot2',.81,.53);layer(460,86,.366,.149,0)})
 }else if(index===8){
  const u=w*(beat(x,.122,.614)-beat(x,1.057,1.618));
  const theta=u*(.503+.024*Math.cos(x*8));
  hips.rotation.x=-theta;
  hips.position.set(0,hips.position.y+.303*(1-Math.cos(theta))+.487*Math.sin(theta),.303*Math.sin(theta)+.487*(Math.cos(theta)-1));
  m.head.rotation.x+=.372*u;chest.rotation.x+=.107*u;
  m.scarf.rotation.y+=.226*u;
  cue(0,.09,()=>chime(1491));cue(1,.275,()=>chime(2093));
  cue(2,1.58,()=>sample('foot1',.307,1.29))
 }else if(index===9){
  cue(0,.078,()=>chime(784));cue(1,.348,()=>tone(310,980,.396,.072,'sine'));
  cue(2,1.253,()=>{chime(1318);sample('foot2',.23,1.25)});
  cue(3,3.304,()=>tone(635,175,.422,.055,'sine'));
  cue(4,4.158,()=>{sample('foot1',.52,.648);chime(659)})
 }
}
function pickActor(e,actors,camera){
 const r=canvas.getBoundingClientRect(),ray=new T.Raycaster(),point=new T.Vector2();
 point.set(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height);
 ray.setFromCamera(point,camera);
 let best,range=Infinity;
 for(const a of actors){
  if(!a)continue;
  const visible=[];
  a.root.traverseVisible(mesh=>{if(mesh.isMesh)visible.push(mesh)});
  const nearest=ray.intersectObjects(visible,false)[0];
  if(nearest&&nearest.distance<range){range=nearest.distance;best=a}
 }
 return best
}
function wireTurntable(el){
 $('skinToggle').onclick=visitLook;
 $('tapAction').onclick=()=>{if(!booth.lineup)playTap(booth.actor)};
 el.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||booth.drag)return;
  booth.drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,yaw:booth.yaw,tilt:booth.tilt};
  el.setPointerCapture(e.pointerId)
 };
 el.onpointermove=e=>{
  const d=booth.drag;
  if(!d||e.pointerId!==d.id)return;
  const dx=e.clientX-d.x,dy=e.clientY-d.y;
  d.moved||=Math.hypot(dx,dy)>(e.pointerType==='mouse'?5:9);
  if(!d.moved||booth.lineup)return;
  booth.yaw=d.yaw+dx*.012;booth.tilt=clamp(d.tilt+dy*.0031,-.24,.29)
 };
 el.onpointerup=e=>{
  const d=booth.drag;
  if(!d||e.pointerId!==d.id)return;
  booth.drag=null;
  if(d.moved||Math.hypot(e.clientX-d.x,e.clientY-d.y)>(e.pointerType==='mouse'?5:9))return;
  const actors=booth.lineup?.map(s=>s.actor)||[booth.actor];
  playTap(pickActor(e,actors,booth.camera))
 };
 el.onpointercancel=el.onlostpointercapture=e=>{if(e.pointerId===booth.drag?.id)booth.drag=null};
 el.onwheel=e=>!booth.lineup&&updateLens(booth.zoom-e.deltaY*.0013);
 const lobby=$('lobby');
 let lastDown=null;
 lobby.addEventListener('pointerdown',e=>{
  lastDown=e.isPrimary&&e.button===0&&!e.target.closest('button,input,label,a,select,#homePane,#squad')?e:null
 });
 lobby.addEventListener('pointerup',e=>{
  const start=lastDown;lastDown=null;
  if(!start||start.pointerId!==e.pointerId||e.target.closest('button,input,label,a,select,#homePane,#squad'))return;
  if(Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)<8)playTap(pickActor(e,[heroRig],portraitCam))
 });
 lobby.addEventListener('pointercancel',()=>lastDown=null);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopGesture()})
}


// A single draw call per performing actor. The accents stay inside the
// photographed scene, and never enter the target or pointer hit lists.
const glintShape=new T.OctahedronGeometry(1),glintInk=new T.MeshBasicMaterial({toneMapped:false});
const accentFrame=new T.Object3D(),accentTint=new T.Color();
function sparkle(a,act){
 if(directional.steady)return;
 const index=a.index,x=act.age;
 let veil=act.dust;
 if(!veil){
  veil=act.dust=new T.InstancedMesh(glintShape,glintInk,48);
  veil.count=0;veil.frustumCulled=false;veil.raycast=()=>{};
  veil.instanceMatrix.setUsage(T.DynamicDrawUsage);a.root.add(veil)
 }
 veil.count=0;
 const ink=(cx,cy,cz,w,h,d,angle,tint)=>{
  const idx=veil.count++;
  accentFrame.position.set(cx,cy,cz);accentFrame.rotation.z=angle;
  accentFrame.scale.set(w,h,d);accentFrame.updateMatrix();
  veil.setMatrixAt(idx,accentFrame.matrix);veil.setColorAt(idx,accentTint.setHex(tint))
 };
 function glow(cx,cy,cz,r,phase){
  ink(cx,cy,cz,.21*r,r,.21*r,phase,0xffdd6c);
  ink(cx,cy,cz,.87*r,.177*r,.208*r,phase,0xffef93);
  ink(cx,cy,cz,.28*r,.32*r,.287*r,phase,0xfffce9)
 }
 function splash(age,count,height,distance,y,c){
  for(let j=0;j<count;j++){
   const u=(age-.011*(j%4))/(.42+.16*Math.cos(j*4)),az=j*2.4;
   if(u<0||u>1)continue;
   const order=(j*3%5)/5;
   const r=.018*Math.sin(pi*u)*(1+.73*order),rho=.296+u*distance*(.66+.5*order);
   ink(Math.cos(az)*rho,y+height*4*u*(1-u)*(.712+.462*order),Math.sin(az)*rho,
    r*.682,r*1.85,r*.73,-u*2.34-j,j%3?c:0xfff9be)
  }
 }
 if(index===9){
  const b=a.parts.bearRoot.position;
  const air=exchangeArc(x);
  if(air>.03){
   for(let j=0;j<7;j++){
    const f=j/7,spin=x*4.15+j*2.39;
    const dir=x<2?-1:1;
    glow(b.x+.268*Math.sin(spin),b.y+.252+dir*.554*f,b.z+.325*Math.cos(spin),
      (.048+.024*Math.cos(x*10+j))*(1-f*.61)*air,spin*.32)
   }
  }
  for(let j=0;j<5;j++){
   const u=(x-1.18-j*.062)/.85;
   if(u>0&&u<1)glow(b.x+(j%2?-.29:.32)*(1+.32*u),b.y+.073+.139*(j%3)+.186*u,b.z+.15,.096*Math.sin(pi*u),u+.37)
  }
  splash(x-.233,12,.16,.482,.03,0xffb439);splash(x-4.15,15,.188,.54,.03,0xffdb6c)
 }else if(index===7){
  splash(x-.829,19,.371,.621,.019,0x80faff);
  splash(x-.896,18,.134,.77,.021,0xa078ed)
 }else if(index===5){
  splash(x-.196,13,.417,.541,.049,0xff5c28);splash(x-.983,17,.263,.501,.013,0xff9326)
 }else if(index===8){
  for(let i=0;i<8;i++){
   const u=(x-.167*i)/.477;
   if(u>0&&u<1)glow(.166,.04+.294*u,-.468-.594*u,.061*Math.sin(pi*u),u)
  }
 }else if(index===6){
  for(let j=0;j<4;j++){
   const u=(x-.23-j*.2)/.7;
   if(u>0&&u<1)glow(.71+.111*u,1.17+.216*u+.087*j,-.22,.083*Math.sin(pi*u),u)
  }
 }else if(index===4){
  const u=Math.min(x-.07,5-x)/.506;
  if(u>0&&u<1)for(let i=0;i<5;i++)glow(.037+(i-2)*.116,1.194+.092*Math.sin(i*8)+.19*u,.67,
   (.052+.022*Math.sin(i*3.75))*Math.sin(pi*u),i+u)
 }
 if(veil.count){
  veil.instanceMatrix.needsUpdate=true;veil.instanceColor.needsUpdate=true
 }
}
