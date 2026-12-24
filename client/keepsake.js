// Record this canvas and its own audio graph. The DOM, room and microphone
// are outside the media stream. Keep a fixed pixel size across orientation changes.
function endActFilm(cancel=false){
 const rec=booth.film;
 if(!rec)return;
 booth.film=null;rec.cancelled=cancel;
 if(rec.encoder&&rec.encoder.state!=='inactive'){
  try{rec.encoder.requestData()}catch{}
  rec.encoder.stop()
 }else releaseTracks(rec);
 stopGesture();$('clipStatus').hidden=true;
 document.body.classList.remove('filming');resize();
 if(booth.open)$('filmMove').focus({preventScroll:true});
 if(cancel)tell('已取消，未保存视频')
}
function saveActFilm(){
 if(!booth.open||booth.lineup||booth.film||document.hidden)return;
 const index=booth.index;
 const rec={data:[],out:canvas,elapsed:0,lead:.49,duration:performances[index][1]+.96};
 const name=(suits[index].outfit||suits[index].name)+'-'+performances[index][0].replace('？','');
 try{
  unlockAudio();stopGesture();booth.drag=null;booth.want=false;
  runTrial(false);booth.actor.preview=null;resetAnkles(booth.actor);
  booth.film=rec;
  document.body.classList.add('filming');
  $('clipStatus').hidden=false;$('clipStop').focus({preventScroll:true});
  gpu.setPixelRatio(1);gpu.setSize(720,1280,false);
  cam.aspect=9/16;cam.updateProjectionMatrix();
  renderActFilm(0);
  rec.stream=canvas.captureStream(30);
  startCanvasEncoder(rec);
  const media=rec.encoder;
  media.ondataavailable=e=>{if(e.data.size)rec.data.push(e.data)};
  media.onerror=()=>{
   if(booth.film===rec)endActFilm(true);
   tell('当前浏览器无法编码，可以先保存照片')
  };
  media.onstop=()=>{
   releaseTracks(rec);
   if(rec.cancelled)return;
   const blob=new Blob(rec.data,{type:media.mimeType||rec.format});
   if(blob.size<4096){tell('未生成完整视频，请再试一次');return}
   sendDownload(blob,'星环截击-'+name+'.'+rec.format.split('/')[1]);
   tell('已生成竖屏短片　'+(blob.size/1048576).toFixed(1)+' MB')
  };
  rec.start=performance.now()
 }catch{
  endActFilm(true);tell('当前浏览器无法保存动作，可以先保存照片')
 }
}
function renderActFilm(dt){
 const {actor,index,stage,camera,film:rec}=booth;
 const x=rec.start===undefined?0:(performance.now()-rec.start)/1000;
 const u=clamp(x/rec.duration);
 if(x>=rec.duration){endActFilm();return}
 if(x>=rec.lead&&!rec.triggered){playTap(actor);rec.triggered=true}
 const until=Math.ceil(rec.duration-x);
 if(rec.left!==until){
  rec.left=until;
  $('clipTime').textContent='正在保存「'+performances[index][0]+'」　'+until+' 秒'
 }
 $('clipBar').value=u*100;
 // A shallow camera arc leaves clearance for both ends of the bicycle
 // and follows the bear off its saddle. No image-space stretch or crop.
 const tilt=Math.sin(pi*u),pulse=x-rec.lead;
 const hop=index===9?exchangeArc(pulse):0;
 const base={4:-.613,5:-.477,6:-.364,7:-.438,8:-1.049,9:-.818}[index];
 const yaw=base+(directional.steady?0:.163*tilt);
 const height=({4:3.53,5:3.995,6:3.444,7:3.441,8:4.37,9:3.921}[index])-(directional.steady?0:tilt*.105)+.382*hop;
 const z=height/(2*Math.tan(16*pi/180)),y=index===5||index===8?1.165:1.052;
 const side=({4:-.076,5:0,6:.066,7:0,8:0,9:-.022}[index])+.375*hop;
 camera.aspect=9/16;
 camera.position.set(side,y+.583,z);camera.lookAt(side,y,0);camera.updateProjectionMatrix();
 actor.root.rotation.y=yaw;actor.mood=0;booth.plinth.rotation.y=yaw;
 animateRig(actor,[0,0,0,0,0,index===4?5:slot,0,0,0,0,0,0,0,0,0],dt,menuClock);
 animateArena(age,dt);
 gpu.clear();gpu.render(world,cam);gpu.render(booth.tint,booth.tintCamera);
 gpu.clearDepth();gpu.render(stage,camera)
}
$('clipStop').onclick=()=>endActFilm(true);
$('filmMove').onclick=saveActFilm;
if(!canvas.captureStream||!window.MediaRecorder)$('filmMove').hidden=true;
document.addEventListener('visibilitychange',()=>{if(document.hidden&&booth.film)endActFilm(true)});
canvas.addEventListener('webglcontextlost',()=>{if(booth.film)endActFilm(true)});
