import {laps,reached} from '../shared/laps.mjs';

// Local trials share the standard movement, gear and camera. No score or
// position ever enters the room API or the survival leaderboard.
let race=null,trackIndex=LAKE,trackLights;
const lapKey=id=>(id===SCHOOL?'lap.9.':'lap.7.')+id;
const bestLap=id=>Number(setting(lapKey(id),0))||0;
const lapText=ms=>(ms/1000).toFixed(2)+' 秒';
function chooseCourse(id){
 trackIndex=id;
 const cfg=laps[id],best=bestLap(id);
 for(const [j,b] of Array.from($('courseTiles').children).entries())b.setAttribute('aria-pressed',String(j===id));
 $('courseName').textContent=cfg.name+'　/　'+cfg.level;
 $('coursePB').textContent=best?'个人最佳 '+lapText(best):'本机暂无记录';
 $('courseText').textContent=cfg.tip;
 $('courseHelp').textContent='穿过 '+cfg.gates.length+' 个光环，移动后开始计时。'+(touchMode?'菜单中可重跑。':'空格跳跃，E 闪步，T 重跑。');
 if(id===SCHOOL)universityModel().catch(()=>{});
 if(id===LAKE)campusModels().catch(()=>{})
}
function openCourses(id=trackIndex){
 if(net||queued||state!=='menu')return;
 if(!$('courseTiles').childElementCount){
  for(const [i,name] of mapNames.entries()){
   const button=document.createElement('button'),img=document.createElement('img'),label=document.createElement('span');
   img.src='/zone'+i+'.jpg?v='+(i===SCHOOL?'10.1':i===3?'10':'7');img.alt='';label.textContent=name;
   button.append(img,label);button.onclick=()=>{chooseCourse(i);confirmTone()};
   $('courseTiles').append(button)
  }
 }
 chooseCourse(id);$('courseHub').showModal();$('runCourse').focus({preventScroll:true})
}
$('parkour').onclick=()=>openCourses();
$('shareCourse').onclick=async()=>{
 const link=location.origin+'/#parkour='+trackIndex;
 try{
  await navigator.clipboard.writeText(link);
  $('courseHelp').textContent='已复制赛道链接。好友打开后可独立挑战同一条路线。'
 }catch{$('shareText').value=link;$('sharePanel').showModal();$('shareText').select()}
};
$('fightCourse').onclick=()=>{
 $('courseHub').close();roomDialog(true,'',true);
 preset({mode:'ffa',mapId:trackIndex,target:6,difficulty:1,seconds:120,pool:0,supply:1,curve:1})
};
$('runCourse').onclick=()=>{
 if(net||queued||state!=='menu')return;
 $('courseHub').close();
 race={id:trackIndex,origGun:slot,fresh:true};start()
};
$('changeCourse').onclick=()=>{if(race?.free){openAtlas(nearestPlace(pos.x,pos.z));return}menu();openCourses()};
$('retryCourse').onclick=()=>{if(race){race.fresh=true;start()}};
function courseLights(){
 const root=group(world),trim=new T.MeshBasicMaterial({color:0x032444}),bright=new T.MeshBasicMaterial({color:0x4fffea});
 function arc(r,width,mat,offset=0,sweep=pi*2){
  const g=new T.Mesh(new T.TorusGeometry(r,width,6,Math.max(6,Math.ceil(sweep*10)),sweep),mat);
  g.rotation.z=offset;root.add(g);return g
 }
 arc(1.205,.074,trim);
 arc(1.215,.045,bright).position.z=.036;
 arc(1.215,.045,bright).position.z=-.036;
 for(let i=0;i<4;i++)arc(1.38,.038,bright,pi*.5*i+.59,.36);
 return {root,bright}
}
function nextLight(){
 const r=race,prev=r.i?r.cfg.gates[r.i-1]:r.cfg.start;
 const [x,z,y]=r.cfg.gates[r.i];
 if(!trackLights)trackLights=courseLights();
 const {root,bright}=trackLights;
 root.visible=true;root.position.set(x,y+1.22,MID+z);
 root.rotation.set(0,Math.atan2(prev[0]-x,prev[1]-z),0);
 bright.color.setHex(r.i===r.cfg.gates.length-1?0xffdf43:0x36ffdc)
}
import {visitPose} from '../client/lookout.mjs';
function enterCourse(){
 const r=race;
 if(r.fresh||r.done){
  selectArena(r.id);clearWorld();clearTraces();release();resetPosition();
  for(const med of medics)med.g.visible=false;
  Object.assign(r,{cfg:laps[r.id],fresh:false,i:0,elapsed:0,done:false,best:bestLap(r.id),since:0,split:0,go:false});
  const b=r.free&&buildings[r.house];
  const entry=b?visitPose(b,r.floor):null;
  const [x,z]=entry?[entry.x,entry.z-MID]:r.free?schoolPlaces[r.place].slice(1):r.cfg.start;
  const y=entry?entry.y:supportAt(x,z+MID,r.free?1.46:28,.31,r.id,r.free&&r.id===SCHOOL);
  pos.set(x,y+1.72,z+MID);runner=lakeBody(x,z+MID,y,r.id,r.free&&r.id===SCHOOL);
  age=revive=pain=marker=streak=stepTime=bannerEnd=0;left=hero=100;
  for(const w of guns){w.left=w.cap;w.cd=0}
  select(preferredEdge,true);
  if(r.free){
   const [,,,tx,tz]=schoolPlaces[r.place];
   yaw=Math.atan2(x-tx,z-tz);
   pitch=r.place===9?.231:r.place===6?.17:r.place===0?.181:.096;
   if(entry){yaw=entry.yaw;pitch=entry.pitch}
   select(r.origGun,true);
   if(r.walkingTour){
    r.tour=beginTour(pos.x,pos.z);
    const target=r.tour.path[1];
    yaw=Math.atan2(pos.x-target[0],pos.z-target[1]);pitch=-.04
   }
  }else{
   const [tx,tz]=r.cfg.gates[0];
   yaw=Math.atan2(x-tx,z-tz);pitch=r.id===2?0:r.id===SCHOOL?.166:-.054;nextLight()
  }
  view()
 }
 $('pulseBtn').hidden=false;
 r.since=performance.now()
}
function leaveCourse(){
 if(!race)return;
 if(trackLights)trackLights.root.visible=false;
 $('retryCourse').hidden=$('changeCourse').hidden=$('pulseBtn').hidden=true;
 select(race.origGun,true);race=null;selectArena(0);
 for(const med of medics)med.g.visible=true;
 if(location.hash.startsWith('#parkour='))history.replaceState(null,'',location.pathname+location.search)
}
function showCoursePause(){
 const r=race,done=r.done;
 $('changeCourse').textContent=r.free?'选择地标':'换赛道';
 if(r.free){
  $('badge').textContent='鹤鸣风光　/　自由漫游';$('title').textContent='漫游暂停';
  $('msg').textContent='当前位置　'+playerZone();
  $('notes').textContent='漫游不限时。按 M 或点左上角雷达前往其他地标。';
  $('go').textContent='继续漫游';$('board').hidden=true;
  $('changeCourse').hidden=false;return
 }
 $('badge').textContent=mapNames[r.id]+'    /    '+laps[r.id].name;
 $('title').textContent=done?lapText(r.elapsed):'竞速暂停';
 $('msg').textContent=done?(r.newBest?'刷新个人最佳':'个人最佳 '+lapText(r.best))+'　全部光环通过':
  r.cfg?'已通过 '+r.i+' / '+r.cfg.gates.length+'　'+lapText(r.elapsed):'准备起跑';
 $('go').textContent=done?'再跑一圈':'继续试跑';
 $('notes').textContent=laps[r.id].tip;$('board').hidden=true;
 $('retryCourse').hidden=!!done||!r.cfg;$('changeCourse').hidden=false
}
function runRace(dt){
 const r=race,now=performance.now();
 if(r.id===SCHOOL&&!districts[SCHOOL].room.userData.landmarks){r.since=now;return}
 age+=dt;tickDash(dt);move(dt);handleWeapon(dt);
 if((held&&slot<2)||fireBuffer>0)shoot();
 if(r.free){
  if(r.tour&&advanceTour(r.tour,pos.x,pos.z)){
   r.stampTime=age+1.42;
   sample('lock',.30,1.09)
  }
  return
 }
 if(!r.go)r.go=walking>.001||lift>0||directional.left>0;
 if(r.go)r.elapsed+=now-r.since;
 r.since=now;
 const {root}=trackLights;
 if(!directional.steady)root.rotation.z=age*.41;
 if(!reached(r.cfg.gates[r.i],pos.x,pos.z-MID,runner.y))return;
 r.split=age+.34;r.i++;
 sample('lock',.34,1.06+r.i*.084);
 if(r.i<r.cfg.gates.length){nextLight();return}
 root.visible=false;state='over';r.done=true;
 r.newBest=!r.best||r.elapsed<r.best;
 if(r.newBest){save(lapKey(r.id),Math.round(r.elapsed));r.best=r.elapsed}
 release();showPause(true);
 if(document.pointerLockElement)document.exitPointerLock()
}
function raceHUD({txt,rect,line,circle,map,screenPos,X,Y,w,h}){
 const r=race;if(!r.cfg||r.done)return;
 if(r.free){
  if(r.tour){tourHUD(r,{txt,rect,line,circle,screenPos,X,Y,w,h});return}
  const inside=buildingAt(pos.x,pos.z,.1);
  const here=inside?insideText(inside):schoolPlaces[nearestPlace(pos.x,pos.z)][0];
  rect(X-179,26,358,49,dark);
  txt('漫游   /   '+here,X,58,21,cyan,'center');
  if(scoped)return;
  rect(X-215,h-86,430,41,dark);
  const roof=inside&&levelAt(inside,runner.y)===inside.count;
  const hint=slot===3&&!touchMode?'X 换镜   /   '+OPTICS[optic].power+'×　 Z 开镜　 M 地图'
   :roof?(touchMode?'点雷达换楼层　点跳跃翻过矮墙':'M 切换楼层　 空格翻过矮墙　 黄色楼梯下楼')
   :inside?(touchMode?'点雷达换楼层　黄色为楼梯　青色为跳窗':'M 切换楼层　黄色楼梯　青色窗沿按空格跳出')
   :touchMode?'点左上角雷达切换地标':'M 校园地图　 Shift 冲刺　 空格 跳跃　 E 闪步';
  txt(hint,X,h-59,17,'white','center');
  return
 }
 const [x,z,y,cue]=r.cfg.gates[r.i],dx=x-pos.x,dz=z+MID-pos.z;
 const dzForward=-dx*Math.sin(yaw)-dz*Math.cos(yaw),dxRight=dx*Math.cos(yaw)-dz*Math.sin(yaw);
 const high=y-runner.y,range=Math.hypot(dx,dz,high),finish=r.i===r.cfg.gates.length-1;
 const col=finish?lemon:cyan;
 let prev=r.cfg.start;
 for(let i=0;i<r.cfg.gates.length;i++){
  const g=r.cfg.gates[i],[ax,ay]=map(prev[0],prev[1]+MID),[bx,by]=map(g[0],g[1]+MID);
  line(ax,ay,bx,by,i<r.i?'#51c3c7':'#e2faff85',1.5);
  if(i!==r.i)circle(bx,by,2,i<r.i?cyan:'#edf3ff');
  prev=g
 }
 const [u,v]=map(x,z+MID);circle(u,v,6,lemon,1.83);
 rect(X-155,26,310,68,dark);
 rect(X-155,90,310*r.i/r.cfg.gates.length,4,cyan);
 txt((r.elapsed/1000).toFixed(2),X-134,71,38,lemon,'left',true);
 txt('光环   '+r.i+' / '+r.cfg.gates.length,X+133,67,20,age<r.split?lemon:'#fff','right');
 const guide=!r.go?(touchMode?'推动摇杆开始计时':'按 W 起跑　移动后计时'):cue;
 const arrow=dzForward<0&&Math.abs(dxRight)<-dzForward*.47?'回头':Math.abs(dxRight)>dzForward*.57?(dxRight>0?'向右':'向左'):high>1.35?'上层':high< -1.4?'下层':'前方';
 const [px,py,visible]=screenPos(V(x,y+2.91,z+MID));
 const ok=visible&&px>120&&px<w-120&&py>152&&py<h-140&&range>2.45;
 const a=ok?px:X,b=ok?py:139;
 const caption=(ok?(finish?'终点':'第 '+(r.i+1)+' 环'):arrow)+'   '+Math.ceil(range)+' m';
 rect(a-67,b-24,134,33,dark);txt(caption,a,b,18,col,'center');
 rect(X-165,h-96,330,44,dark);txt(guide,X,h-66,22,'#fff','center');
 if(!touchMode)txt('空格 跳跃　　 E '+(directional.wait?directional.wait.toFixed(1)+'s':'闪步')+'　　 T 重跑　　 Esc 暂停',X,h-22,16,'#fff','center');
 if(r.best)txt('最佳  '+lapText(r.best),w-40,65,19,'#fff','right')
}
