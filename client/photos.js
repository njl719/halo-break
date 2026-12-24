
// A dedicated camera photographs the actual, poseable game meshes.
const dossiers=[,,,,
 ['听雨刀客','没哭，刀太亮。','奶娃从不让刀锋沾上雨水。别人问起脸上那一滴，他总把刀藏到身后。'],
 ['云巅守门人','我才没有生气！','小孩把风绑成两条红绸。云巅的钟声一响，她就提枪奔向最热闹的地方。'],
 ['寻路侦察员','看我尾巴，别信我指的方向。','扎啤跑过赤金沙海的每条岔路。地图背面是他画给队友的回家路线。'],
 ['玄岩搬运工','我轻一点。','霸霸能单手抬起一艘船。为了不踩碎船坞的夜灯，他每次出门都穿软底白靴。'],
 ['船坞急件骑手','开一下门，胜利到了！','风停了，鹈骑照样准时送件。背包里有港口的信，长嘴里还藏着一份夜宵。'],
 ['秦风装扮','朕的快递，八百里加急！','鹈骑给北极熊送去一箱鲜鱼，换来一程顺风车。至于谁骑谁，得看熊的心情。']
];
const booth={open:false,stage:null,camera:null,pose:0,actor:null,yaw:0,zoom:1,tilt:0,drag:null,want:false};
function setupBooth(){
 const scene=booth.stage=new T.Scene();studio(scene);
 booth.camera=new T.PerspectiveCamera(32,1,.05,19);
 const plinth=booth.plinth=group(scene);
 cyl(plinth,0x101932,0,-.123,0,1.046,.228,'y',72);
 cyl(plinth,0x274360,0,-.044,0,1.077,.035,'y',72);
 cyl(plinth,0x24304a,0,-.019,0,.97,.041,'y',72);
 cyl(plinth,0x45ffed,0,-.081,0,1.067,.018,'y',72,true);
 for(let i=0;i<60;i++){
  const a=i*pi/30;
  const tick=box(plinth,i%5?0x37647b:0xadfff8,.911*Math.sin(a),.0035,.911*Math.cos(a),.016,.006,i%5?.033:.082,true);
  tick.rotation.y=a
 }
 bake(plinth);
 const ring=new T.Mesh(new T.RingGeometry(.978,.992,72),new T.MeshBasicMaterial({color:0x63fef5}));
 ring.rotation.x=-pi/2;ring.position.y=.004;plinth.add(ring);
 const soft=new T.Mesh(new T.CircleGeometry(.58,36),new T.MeshBasicMaterial({color:0x070c18,opacity:.51,transparent:true}));
 soft.rotation.x=-pi/2;soft.position.y=.004;plinth.add(soft);
 booth.tint=new T.Scene();booth.tintCamera=new T.OrthographicCamera(-1,1,1,-1,.01,2);
 const wash=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({color:0x081938,transparent:true,opacity:.49,depthTest:false,depthWrite:false}));
 wash.position.z=-1;booth.tint.add(wash)
}
function galleryLink(){
 if(!booth.open||booth.fromRound||net)return;
 const frame=booth.lineup?'cast&looks='+booth.lineup.map(s=>s.index).join(''):suits[booth.index].key.toLowerCase();
 const target='#hero='+frame+(currentMap?'&map='+currentMap:'');
 if(location.hash!==target)history.replaceState(null,'',location.pathname+location.search+target)
}
function chooseActor(i){
 resetPhotoLabel();stopGesture();
 if(booth.actor)retireRig(booth.actor);
 const role=suits[i],d=dossiers[i];
 booth.plinth.position.y=0;
 booth.actor=rig(i,booth.stage,true);booth.index=i;booth.yaw=i===9?-.885:i===8?-1.163:i===4?-.61:-.423;booth.tilt=0;
 runTrial(false);booth.smoothZoom=1;
 $('cardName').textContent=role.name;$('cardSub').textContent=pilotNumber(i)+' / '+role.key+'　'+d[0];
 $('quip').textContent='“'+d[1]+'”';$('story').textContent=d[2];
 $('portraits').style.setProperty('--tone',role.tone);
 $('encoreDemo').textContent=i===6?'胜利舞':'胜利秀';
 $('wear').textContent='使用'+(role.outfit||role.name);
 for(const k of castIds)$('casting').children[castIds.indexOf(k)].setAttribute('aria-pressed',String(k===pilotOf(i)));
 if(i===8||i===9)booth.courier=i;
 skinControls(i);galleryLink();
 updateLens(1);confirmTone()
}
function updateLens(q){
 booth.zoom=clamp(q,.81,1.86);
 $('switchLens').textContent=q>1.15?'全身':'近景'
}
function openShowcase(){
 if(net||state!=='menu'||forgeOpen)return;
 stopGesture();
 if(!booth.stage)setupBooth();
 for(const i of castIds){
  const c=$('casting').children[castIds.indexOf(i)].firstChild;
  c.getContext('2d').clearRect(0,0,c.width,c.height);
  c.getContext('2d').drawImage($('face'+i),0,0,c.width,c.height)
 }
 booth.courier=suit===9?9:8;
 unlockAudio();booth.open=true;booth.pose=0;booth.original=currentMap;
 $('switchZone').textContent=mapNames[currentMap];$('switchPose').textContent='庆祝';
 $('lobby').hidden=true;$('portraits').hidden=false;
 chooseActor(suit);$('closeGallery').focus();
 showHint()
}
function closeShowcase(){
 if(!booth.open)return;
 if(booth.film)endActFilm(true);
 stopGesture();
 const end=booth.fromRound;
 if(booth.lineup)clearLineup();
 if(booth.actor){retireRig(booth.actor);booth.actor=null}
 booth.open=false;booth.drag=null;booth.want=false;
 $('portraits').hidden=true;selectArena(end&&net?net.room.mapId:booth.original);
 if(end){$('honours').hidden=false;$('matchPhoto').focus();return}
 if(new URLSearchParams(location.hash.slice(1)).has('hero'))history.replaceState(null,'',location.pathname);
 $('lobby').hidden=false;
 $('agentTag').focus()
}
function sendDownload(blob,filename){
 if(!blob||!blob.size){tell('保存失败，请重试');return}
 const url=URL.createObjectURL(blob),a=document.createElement('a');
 a.download=filename;a.href=url;document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),55000)
}
function resetPhotoLabel(){
 clearTimeout(booth.photoTimer);$('snapshot').textContent='保存照片'
}
function photoOf(c,label){
 const subject=booth.lineup||booth.actor;
 c.toBlob(b=>{
  sendDownload(b,label+'.png');
  // Confirm the completed encoding inline without covering the mobile roster.
  if(!b?.size||c!==canvas||!booth.open||subject!==(booth.lineup||booth.actor))return;
  clearTimeout(booth.photoTimer);$('snapshot').textContent='照片就绪';
  booth.photoTimer=setTimeout(resetPhotoLabel,1510)
 },'image/png')
}
function renderShowcase(dt){
 if(booth.film){renderActFilm(dt);return}
 if(booth.lineup){renderLineup(dt);return}
 const {stage,camera,actor,index}=booth,narrow=A<=1;
 const zoom=booth.smoothZoom=directional.steady?booth.zoom:dampTo(booth.smoothZoom,booth.zoom,18,dt);
 animateArena(age,dt);ctx.clearRect(0,0,W,H);
 const ratio=gpu.getPixelRatio();
 if(booth.want)gpu.setPixelRatio(Math.max(ratio,Math.min(3.5,1920/Math.max(W,H))));
 gpu.clear();gpu.render(world,cam);gpu.render(booth.tint,booth.tintCamera);
 const flight=narrow&&index===9?exchangeArc(taps.get(actor)?.age||0):0;
 const h=(narrow?Math.max(4.72,2.16/A)+.32*flight:3.17+(index>=8?.37*clamp((1.43-A)*2.6):0))/zoom;
 const z=h/(2*Math.tan(16*pi/180));
 const y=1.004+(zoom-1)*.841+(narrow?.018+.117*flight:.046);
 const x=narrow?(.336*Math.cos(booth.yaw)-.166*Math.sin(booth.yaw))*flight:-Math.min(.415,h*A*.079);
 camera.aspect=A;camera.position.set(x,y+.697+booth.tilt*z,z);camera.lookAt(x,y,0);camera.updateProjectionMatrix();
 actor.root.rotation.y=booth.yaw;actor.mood=booth.pose;booth.plinth.rotation.y=booth.yaw;
 animateRig(actor,previewPose(actor,index===4?5:slot,dt),dt,menuClock);
 gpu.clearDepth();gpu.render(stage,camera);
 if(booth.want){
  photoOf(canvas,'星环截击-'+suits[index].name+'-'+mapNames[currentMap]);gpu.setPixelRatio(ratio);booth.want=false;
 }
}
function wireShowcase(){
 for(const i of castIds){
  const b=document.createElement('button'),c=document.createElement('canvas');
  b.dataset.look=i;b.title=suits[i].name;b.setAttribute('aria-label',b.title);c.width=c.height=128;
  b.append(c);b.onclick=()=>booth.lineup?editLineup(i):chooseActor(i===8?booth.courier:i);$('casting').append(b)
 }
 $('agentTag').onclick=galleryDoor.onclick=openShowcase;
 $('closeGallery').onclick=closeShowcase;
 $('wear').onclick=()=>{if(booth.lineup){toggleLineup();return}pickSuit(booth.index);closeShowcase();confirmTone()};
 $('switchPose').onclick=()=>{if(!booth.lineup)runTrial(false);booth.pose=1-booth.pose;$('switchPose').textContent=booth.pose?'待机':'庆祝';confirmTone()};
 $('switchLens').onclick=()=>booth.lineup?rotateLineup(1):updateLens(booth.zoom>1.15?1:1.61);
 $('switchZone').onclick=()=>{selectArena((currentMap+1)%mapNames.length);$('switchZone').textContent=mapNames[currentMap];galleryLink();confirmTone()};
 $('snapshot').onclick=()=>booth.want=true;
 const el=$('turntable');
 wireTurntable(el);
 addEventListener('keydown',e=>{
  if(!booth.open)return;
  if(booth.film){if(e.code==='Escape')endActFilm(true);return}
  if(e.code==='Escape'){closeShowcase();return}
  if(booth.lineup){
   if(e.code==='ArrowLeft'||e.code==='ArrowRight')rotateLineup(e.code==='ArrowLeft'?-1:1);
   return
  }
  if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
   const next=castIds[(castIds.indexOf(pilotOf(booth.index))+(e.code==='ArrowLeft'?4:1))%5];
   chooseActor(next===8?booth.courier:next)
  }
 })
}
