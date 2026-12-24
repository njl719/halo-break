// Cast photographs reuse the game rigs. A round contributes suit indices only.
const newCast=[5,7,4,6,8];
function clearLineup(){
 stopGesture();
 for(const spot of booth.lineup||[])retireRig(spot.actor);
 booth.lineup=null;booth.fromRound=false;booth.lineupScene=null;
 $('portraits').classList.remove('lineup','squadPhoto');
 $('galleryTitle').textContent='角色图鉴';
 $('closeGallery').textContent='返回大厅';
 $('groupShot').hidden=false;$('groupShot').textContent='多人合影';$('groupShot').setAttribute('aria-pressed','false');
 $('switchLens').textContent='近景';
 showHint()
}
function arrangeLineup(indices){
 resetPhotoLabel();
 // Match by instance, including repeated outfits in a real round photo.
 // Unchanged performers retain their voice, cloth phase and action clock.
 const pool=booth.lineup?.slice()||[],fresh=!booth.lineup;
 if(fresh){
  stopGesture();booth.lineupScene=new T.Scene();studio(booth.lineupScene);
  booth.stageHeight=0
 }
 const scene=booth.lineupScene;
 const stage=booth.lineup=indices.map((index,i)=>{
  const k=pool.findIndex(a=>a.index===index);
  if(k>=0)return pool.splice(k,1)[0];
  const node=group(scene),actor=rig(index,node,true);
  const base=booth.plinth.clone();base.position.setScalar(0);base.rotation.y=0;node.add(base);
  return {index,node,actor,base,phase:i*.59,enter:fresh?-2:menuClock}
 });
 for(const spot of pool){retireRig(spot.actor);scene.remove(spot.node)}
 for(const id of castIds)$('casting').children[castIds.indexOf(id)].setAttribute('aria-pressed',String(indices.some(i=>pilotOf(i)===id)));
 if(indices.includes(8)||indices.includes(9))booth.courier=indices.includes(9)?9:8;
 skinControls(booth.courier||8);galleryLink();
 $('galleryTitle').textContent=booth.fromRound?'本局合影':'角色合影';
 $('dragHint').textContent=booth.fromRound?'只保存角色与场景，不含房号和昵称':'点角色互动，点头像增减　　'+stage.length+' / 5';
 confirmTone()
}
function startLineup(indices,fromRound=false){
 booth.fromRound=fromRound;booth.drag=null;booth.want=false;
 $('portraits').classList.add('lineup');$('portraits').classList.toggle('squadPhoto',fromRound);
 $('closeGallery').textContent=fromRound?'返回战绩':'返回大厅';
 $('groupShot').hidden=fromRound;$('groupShot').textContent='单人图鉴';$('groupShot').setAttribute('aria-pressed','true');
 $('switchLens').textContent='换站位';$('wear').textContent='单人图鉴';
 arrangeLineup(indices)
}
function toggleLineup(){
 if(booth.lineup){clearLineup();chooseActor(booth.index);return}
 startLineup(newCast.map(id=>id===8?booth.courier:id))
}
function rotateLineup(step){
 const q=booth.lineup;step>0?q.unshift(q.pop()):q.push(q.shift());
 galleryLink();confirmTone()
}
function editLineup(i){
 if(booth.fromRound)return;
 const selected=booth.lineup.map(l=>l.index);
 if(i===8)i=booth.courier;
 if(selected.includes(i)){
  if(selected.length<=2){tell('合影至少 2 人，查看单人请点「单人图鉴」');return}
  selected.splice(selected.indexOf(i),1)
 }else{
  if(selected.length>=5)return;
  selected.push(i)
 }
 arrangeLineup(selected)
}
$('groupShot').onclick=toggleLineup;
$('matchPhoto').onclick=()=>{
 if(!net||net.playing||!honours.open||cinema.playing)return;
 const rows=matchResults(net);
 const players=rows.slice(0,LIMIT);
 const local=rows.find(r=>r.pid===net.me.pid);
 if(local&&!players.includes(local))players[players.length-1]=local;
 const ids=players.map(m=>legacySuit(m.suit));
 if(ids.length<2)return;
 endPerformance();booth.open=true;booth.pose=1;booth.original=currentMap;
 $('switchZone').textContent=mapNames[currentMap];$('switchPose').textContent='待机';
 $('honours').hidden=true;$('portraits').hidden=false;
 startLineup(ids,true);$('closeGallery').focus()
};
function renderLineup(dt){
 const {lineup:cast,camera}=booth,n=cast.length;
 const narrow=A<=1,two=narrow&&n>2,back=two?Math.ceil(n/2):0;
 const count=two?back:n,span=1.5,raised=clamp(1.15/A,1.68,2.51);
 const targetH=narrow?Math.max(two?6.57:4.62,(span*count+1.01)/A):Math.max(3.84,(span*n+.88)/A);
 const immediate=booth.want||directional.steady||!booth.stageHeight||booth.stageAspect!==A;
 const h=booth.stageHeight=immediate?targetH:dampTo(booth.stageHeight,targetH,12,dt);
 booth.stageAspect=A;
 const middle=(two?1.04+raised*.5:1.04)+(narrow?0:.05*h);
 const z=h/(2*Math.tan(16*pi/180));
 camera.aspect=A;camera.far=Math.max(24,z+6);
 camera.position.set(0,middle+.103*z,z);camera.lookAt(0,middle,0);camera.updateProjectionMatrix();
 for(const [i,spot] of cast.entries()){
  const {node,index,actor,base}=spot,isBack=i<back,total=isBack?back:n-back;
  const offset=(isBack?i:i-back)-(total-1)/2;
  const side=offset/Math.max(1,(total-1)/2),front=isBack?-.795:two?.292:.22-.57*Math.abs(side);
  const x=span*offset+(index===4?.125:index===5?.058:0),y=isBack?raised:0;
  if(spot.x!==x||spot.y!==y||spot.z!==front){
   spot.origin=spot.x==null||immediate?null:node.position.clone();
   spot.x=x;spot.y=y;spot.z=front;spot.at=menuClock
  }
  if(immediate||!spot.origin){
   node.position.set(x,y,front);spot.origin=null
  }else{
   const u=beat(menuClock-spot.at,0,.389),arc=Math.sin(pi*u);
   node.position.set(x,y,front).lerp(spot.origin,1-u);
   if(Math.abs(spot.origin.x-x)>2.17){node.position.z+=.81*arc;node.position.y+=.167*arc}
   if(u===1)spot.origin=null
  }
  node.scale.setScalar(immediate?1:.87+.13*beat(menuClock-spot.enter,0,.206));
  const scale=index===9?.848:index===8?.9:index===7?1.057:index===6?.909:.956;
  actor.root.scale.setScalar(scale);base.scale.set(.668,1,.668);
  const heading=(index===9?-.689:index===8?-.898:index===4?-.676:-.34)-.226*side;
  actor.root.rotation.y=immediate||!spot.ready?heading:dampTo(actor.root.rotation.y,heading,13,dt);
  spot.ready=true;
  actor.mood=booth.pose;
  animateRig(actor,[0,0,0,0,0,index===4?5:0,0,0,0,0,0,0,0,0,0],dt,menuClock+spot.phase)
 }
 animateArena(age,dt);ctx.clearRect(0,0,W,H);
 const snap=booth.want,ratio=gpu.getPixelRatio();
 if(snap)gpu.setPixelRatio(Math.max(ratio,Math.min(3.5,1920/Math.max(W,H))));
 gpu.clear();gpu.render(world,cam);gpu.render(booth.tint,booth.tintCamera);
 gpu.clearDepth();gpu.render(booth.lineupScene,camera);
 if(snap){
  booth.want=false;photoOf(canvas,'星环截击-合影-'+mapNames[currentMap]);
  gpu.setPixelRatio(ratio)
 }
}
