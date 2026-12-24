import {schoolPlaces,schoolFocus,campusDistricts} from '../shared/campus.mjs';

import {beginTour,advanceTour,itinerary} from '../shared/tour.mjs';
import {facadeView} from '../client/framing.mjs';
const atlas=$('schoolAtlas'),atlasState={place:0,since:0,prior:0,model:null},miniState={held:false};
const viewpoints=[
 [26,33,-159,24,10,-262,57],[-58,28,-371,0,8,-284,65],
 [-56,36,-237,-135,9,-319,67],[141,36,-138,195,11,-235,66],
 [-81,65,77,-187,1,-31,61],[58,36,119,32,9,2,64],
 [-106,34,144,-193,9,104,58],[-65,33,227,-27,6,157,62],
 [-94,71,362,-184,3,271,59],[-10,24,418,-35,10,329,54],
 [48,11.7,597,33,6.7,516,50],[-121,32,-406,-187,9,-477,62],
 [163,55,-431,59,5,-550,65],[-176,20,-653,-104,1,-779,57]
];
const zoneTitles=['北区','北区','北区','北区','北区','北区','中轴','中轴','南区','南区','南区','驭马体育公园','驭马体育公园','后官湖'];
const placeKey=i=>String(i+1).padStart(2,'0');
function nearestPlace(x,z){
 let best=Infinity,index=0;
 for(const [i,[,a,q]] of schoolPlaces.entries()){
  const d=(x-a)**2+(z-q-MID)**2;
  if(d<best){best=d;index=i}
 }
 return index
}
function sketchSchool(){
 if(atlasState.model)return atlasState.model;
 const tile=document.createElement('canvas');tile.width=360;tile.height=800;
 const c=tile.getContext('2d'),p=c.createImageData(360,800);
 const {ground,span,land}=schoolField();
 const colors=[[31,69,74],[25,106,149],[106,135,141],[87,162,136],[203,210,187],[182,199,202],[128,161,163]];
 for(let j=0;j<800;j++)for(let i=0;i<360;i++){
  const k=1440*j+2*i,v=Math.max(ground[k],ground[k+1],ground[k+720],ground[k+721]);
  const color=colors[span[k]?4:v>=12?5:v>=3?6:land[k]];
  const a=(j*360+i)*4;
  p.data[a]=color[0];p.data[a+1]=color[1];p.data[a+2]=color[2];p.data[a+3]=atlasState.surface&&!span[k]&&v<3&&land[k]!==1?139:255
 }
 c.putImageData(p,0,0);
 if(atlasState.surface){
  c.save();c.globalCompositeOperation='destination-over';c.imageSmoothingQuality='high';
  c.drawImage(atlasState.surface,0,0,360,800);c.restore()
 }
 for(const b of buildings){
  c.save();c.translate(180+b.x*.5,400+(b.z-MID)*.5);c.rotate(-b.yaw);c.scale(.25,.25);
  c.fillStyle=b.kind==='dorm'?'#9fc6ee':b.kind==='library'?'#f7bd71':'#e9c1ae';
  c.fillRect(-b.w,-b.d,b.w*2,b.d*2);
  for(const a of b.front)c.fillRect(2*a.x-a.w,b.d-.3,a.w*2,a.reach*2+.3);
  c.fillStyle='#1a4551';c.fillRect(-1.56,2*frontZ(b,0)-2.98,3.12,3);c.restore()
 }
 return atlasState.model=tile
}
function drawAtlas(){
 const c=$('schoolPlan').getContext('2d');
 c.drawImage(sketchSchool(),0,0);
 c.textAlign='center';c.textBaseline='middle';c.font='bold 21px Arial';
 c.fillStyle='#b9ebf4';c.fillText('N',334,31);
 c.fillRect(333,48,2,32);
 const b=atlasState.house;
 if(b){
  c.save();c.translate(180+b.x*.5,400+(b.z-MID)*.5);c.rotate(-b.yaw);c.scale(.25,.25);
  c.fillStyle=lemon;c.fillRect(-b.w,-b.d,b.w*2,b.d*2);
  c.lineWidth=6;c.strokeStyle='#0e1e35';c.strokeRect(-b.w,-b.d,b.w*2,b.d*2);
  c.lineWidth=7;c.strokeStyle=lemon;c.strokeRect(-b.w-8,-b.d-8,b.w*2+16,b.d*2+16);
  c.restore();return
 }
 const offsets=[[0,0],[-7,16],[-10,0],[9,0],[0,0],[24,-5],[-10,0],[15,-3],[0,0],[16,0],[0,0],[-6,0],[12,0],[0,0]];
 atlasState.anchors=schoolPlaces.map(([,x,q],i)=>[180+x*.5+offsets[i][0],400+q*.5+offsets[i][1]]);
 for(let i of [...schoolPlaces.keys()].sort((a,b)=>(a===atlasState.place)-(b===atlasState.place))){
  const [x,y]=atlasState.anchors[i],chosen=i===atlasState.place;
  c.beginPath();c.arc(x,y,chosen?24:19,0,pi*2);
  c.fillStyle=chosen?lemon:'#0b1d36';c.fill();
  c.strokeStyle=chosen?'#081729':'#b6f9f8';c.lineWidth=chosen?5:2.5;c.stroke();
  c.fillStyle=chosen?'#071b26':'white';c.fillText(placeKey(i),x,y+.8)
 }
}
function setPlace(i){
 housePanel(false);atlasState.house=null;outdoorLabels();
 if(!$('visitNow').disabled)$('atlasCaption').textContent=atlasTip();
 atlasState.place=i;atlasState.since=performance.now();
 if(atlas.open&&!race)mapBookmark('campus='+i);
 $('districtNo').textContent='HEMING   /   '+zoneTitles[i]+'    '+placeKey(i);
 $('placeName').textContent=schoolPlaces[i][0];
 for(const [n,b] of Array.from($('schoolPlaces').children).entries())b.setAttribute('aria-pressed',String(i===n));
 drawAtlas()
}
function openAtlas(i=atlasState.place){
 if(net||queued||atlas.open||!(state==='menu'||race?.free))return;
 if(state==='play')pause();
 if(!$('schoolPlaces').childElementCount){
  for(const [n,[title]] of schoolPlaces.entries()){
   const b=document.createElement('button'),s=document.createElement('span');
   s.textContent=placeKey(n);b.append(s,title);
   b.onclick=()=>{setPlace(n);confirmTone()};
   $('schoolPlaces').append(b)
  }
 }
 atlasState.prior=currentMap;
 selectArena(SCHOOL);document.body.classList.add('atlasOn');
 $('trainHere').hidden=$('hostHere').hidden=!!race;
 $('visitNow').textContent=race?'传送并继续':'从这里漫游';
 $('tourCampus').textContent=race?'步行前往':'环校打卡';
 $('visitNow').disabled=$('tourCampus').disabled=true;
 $('atlasCaption').textContent='正在载入全校模型…';
 setPlace(i);atlas.showModal();$('closeAtlas').focus({preventScroll:true})
}
function renderAtlas(dt){
 if(survey.active){renderSurvey(dt);return}
 const i=atlasState.place,[x,y,q,tx,ty,tq,fov]=atlasState.house?houseView(atlasState.house,atlasState.floor,atlasState.exterior):viewpoints[i],t=performance.now()*.001;
 const shift=directional.steady||atlasState.house?0:Math.sin((t-atlasState.since*.001)*.315)*2.2;
 cam.position.set(x+shift,y,MID+q);cam.lookAt(tx,ty,MID+tq);
 cam.fov=atlasState.house&&atlasState.exterior&&W<H?Math.min(108,fov+32):fov;cam.setViewOffset(W,H,W>H?-Math.min(W*.18,194):0,W>H?0:H*.205,W,H);
 cam.userData.sky.position.copy(cam.position);
 animateArena(t,dt);gpu.clear();
 gpu.render(world,cam);
 if($('visitNow').disabled&&districts[SCHOOL].room.userData.landmarks){
  $('visitNow').disabled=$('tourCampus').disabled=false;
  $('atlasCaption').textContent=atlasTip()
 }else if($('visitNow').disabled&&performance.now()-atlasState.since>6000){
  $('atlasCaption').textContent='网络较慢，正在重新连接全校场景。'
 }
}
function closeAtlas(keep=false){
 if(!atlas.open)return;
 leaveSurvey();atlas.close();document.body.classList.remove('atlasOn');
 cam.clearViewOffset();cam.fov=66;cam.updateProjectionMatrix();
 if(!keep)selectArena(atlasState.prior);
 if(/^#(campus|inside|gis)/.test(location.hash))history.replaceState(null,'',location.pathname+location.search)
}
$('schoolVisit').onclick=()=>{openAtlas(5);if(atlas.open)enterSurvey('north')};
$('closeAtlas').onclick=()=>closeAtlas();
atlas.addEventListener('cancel',e=>{e.preventDefault();closeAtlas()});
$('schoolPlan').onclick=e=>{
 const r=e.currentTarget.getBoundingClientRect(),x=360*(e.clientX-r.left)/r.width,y=800*(e.clientY-r.top)/r.height;
 if(atlasState.house){
  const u=x*2-360,v=y*2-800+MID;
  const near=buildingAt(u,v,.68)||buildings.reduce((p,h)=>Math.hypot(u-p.x,v-p.z)<Math.hypot(u-h.x,v-h.z)?p:h);
  setInterior(near);confirmTone();return
 }
 let d=Infinity,best=0;
 atlasState.anchors.forEach(([a,b],i)=>{const v=(x-a)**2+(y-b)**2;if(v<d){d=v;best=i}});
 setPlace(best);confirmTone()
};
function visitSelection(){
 closeAtlas(true);
 race={free:true,id:SCHOOL,origGun:race?.origGun??slot,place:atlasState.place,fresh:true,house:atlasState.house?.id,floor:atlasState.floor};
 start()
}
$('visitNow').onclick=visitSelection;
$('tourCampus').onclick=()=>{
 if(atlasState.house){
  atlasState.exterior=!atlasState.exterior;
  $('tourCampus').textContent=atlasState.exterior?'查看楼层':'查看外观';
  if(!$('visitNow').disabled)$('atlasCaption').textContent=atlasTip();
  confirmTone();return
 }
 closeAtlas(true);
 if(race?.free){
  race.tour=beginTour(pos.x,pos.z,[atlasState.place]);
  race.stampTime=0
 }else{
  race={free:true,id:SCHOOL,origGun:slot,place:itinerary[0],fresh:true,walkingTour:true}
 }
 start()
};
function schoolRoom(training){
 closeAtlas();roomDialog(true,'',training);
 preset({mode:training?'ffa':'team',mapId:SCHOOL,venue:venueOf(atlasState.house),target:training?6:0,difficulty:training?0:1,seconds:300,pool:0,supply:1,curve:+training})
}
$('trainHere').onclick=()=>schoolRoom(true);
$('hostHere').onclick=()=>schoolRoom(false);
function atlasShortcut(){
 if(currentMap!==SCHOOL||state!=='play'||detached)return;
 if(race?.free){
  const h=buildingAt(pos.x,pos.z);
  openAtlas(nearestPlace(pos.x,pos.z));
  if(h)setInterior(h,levelAt(h,runner?.y||1))
 }
 else miniState.held=true
}
function fullMap(c,w,h){
 const X=w*.5,Y=h*.5,scale=Math.min((h-108)/800,(w-492)/360);
 const x0=X-180*scale,y0=Y-400*scale;
 c.save();c.fillStyle='#061427ed';c.fillRect(0,0,w,h);
 c.drawImage(sketchSchool(),x0,y0,scale*360,scale*800);
 c.fillStyle='#fff';c.font='bold 20px Microsoft YaHei';c.textAlign='center';
 c.fillText('鹤鸣风光    /    全域地图',X,34);
 const marks=schoolPlaces.map(([n,x,z])=>({name:n,x:X+x*scale*.5,y:Y+z*scale*.5})).sort((a,b)=>a.y-b.y);
 for(const s of [-1,1]){
  let v=y0;
  c.textAlign=s<0?'right':'left';c.lineWidth=1;c.font='bold 18px Microsoft YaHei';
  for(const m of marks.filter((_,i)=>i%2===(s>0?1:0))){
   const a=X+s*(180*scale+49),b=Math.max(v,m.y);
   c.strokeStyle='#9bded8aa';c.beginPath();c.moveTo(m.x,m.y);
   c.lineTo(X+s*(180*scale+9),m.y);c.lineTo(a-8*s,b);c.stroke();
   c.fillStyle='#fff';c.fillText(m.name,a,b+6);
   c.fillRect(m.x-2.2,m.y-2.2,4.4,4.4);v=b+34
  }
 }
 const pin=(x,z,color,r)=>{
  c.beginPath();c.arc(X+x*scale*.5,Y+(z-MID)*scale*.5,r,0,pi*2);
  c.fillStyle=color;c.fill();c.strokeStyle='#09182c';c.lineWidth=2;c.stroke()
 };
 if(activeRound()){
  for(const e of net.actors.values())if(e.m.hp&&friends(net.me,e.m)&&e.rig.root.visible)pin(e.view[0],e.view[2],cyan,5.6);
  const home=indoorVenues[net.room.venue-1];
  const [cx,cz]=home?[home.x,home.z-MID]:schoolFocus(activeDistrict(net.room,serverTime()));
  c.beginPath();c.arc(X+cx*scale*.5,Y+cz*scale*.5,32*scale,0,pi*2);c.lineWidth=2;c.strokeStyle=lemon;c.stroke()
 }
 pin(pos.x,pos.z,lemon,8.5);
 c.fillStyle='#f9e981';c.textAlign='center';c.font='bold 17px Microsoft YaHei';
 c.fillText('黄色为当前位置　　'+(activeRound()?'圆圈为当前集结区　　':'')+'松开返回',X,h-21);
 c.restore()
}

// Navigation stays local. The clues show no opponents or online positions.
function tourRadar(t,map,line,circle){
 if(t.i===t.order.length)return;
 let p=map(pos.x,pos.z);
 for(const [x,z] of t.path.slice(1)){
  const next=map(x,z);
  line(...p,...next,'#12232c',5.4);
  line(...p,...next,lemon,2.82);p=next
 }
 circle(...p,6,lemon,2.3);circle(...p,2.3,'white')
}
function tourHUD(r,{txt,rect,line,circle,screenPos,X,Y,w,h}){
 const t=r.tour,done=t.i===t.order.length,all=t.order===itinerary;
 const n=t.i,goal=t.order[done?n-1:n],name=schoolPlaces[goal][0];
 const stop=all?n+' / '+itinerary.length:'导航';
 const label=done?(all?'环校完成　14 / 14':'已到达　'+name):stop+'　'+name+'　'+Math.ceil(t.distance)+' m';
 rect(X-182,23,364,58,dark);
 txt(label,X,59,22,done?lemon:'white','center');
 if(all)for(let j=0;j<itinerary.length;j++)rect(X-180+j*26,78,22,4,j<n?lemon:'#486275');
 if(!done){
  const [,p]=t.path,dx=p[0]-pos.x,dz=p[1]-pos.z,d=Math.max(.01,Math.hypot(dx,dz));
  const ahead=-dx*Math.sin(yaw)-dz*Math.cos(yaw),side=dx*Math.cos(yaw)-dz*Math.sin(yaw);
  const direction=Math.atan2(side,ahead);
  const x=X+clamp(direction*150,-181,181);
  if(ahead<.45*d||d<1.1){
   const cue=ahead<-.75*d?'回头':side<0?'向左':'向右';
   rect(x-42,104,84,33,dark);txt(cue,x,127,18,lemon,'center')
  }else{
   const l=Math.min(6.6,d),targetX=pos.x+l*dx/d,targetZ=pos.z+l*dz/d;
   const ground=supportAt(targetX,targetZ,runner.y+2.8,.175,SCHOOL,!!runner.explore);
   const [u,v,show]=screenPos(V(targetX,ground+.51,targetZ));
   const a=show?clamp(u,194,w-194):x,b=show?clamp(v,138,h-117):137;
   for(const [width,color] of [[9,'#081927ef'],[4,lemon]]){
    for(let j=0;j<2;j++)for(const sign of [-1,1])line(a+sign*14,b+j*10,a,b-8+j*10,color,width)
   }
  }
 }
 const tip=touchMode?'点左上角雷达选择地标':'M 校园地图　 Shift 冲刺　 空格 跳跃　 E 闪步';
 const checked=r.stampTime>age&&!done;
 rect(X-211,h-85,422,41,dark);
 txt(checked?'已打卡　'+schoolPlaces[t.order[n-1]][0]:tip,X,h-58,18,checked?lemon:'white','center')
}

// Both menus address the same campus. Free exploration chooses a floor.
// Room invitations share the building and let the common spawner place seats.
function housePanel(on){
 leaveSurvey();
 $('schoolPlaces').hidden=on;$('indoorPanel').hidden=!on;
 $('indoorTab').setAttribute('aria-pressed',String(on));
 $('outdoorTab').setAttribute('aria-pressed',String(!on));
 atlas.classList.toggle('within',on)
}
function outdoorLabels(){
 $('visitNow').textContent=race?'传送并继续':'从这里漫游';
 $('tourCampus').textContent=race?'步行前往':'环校打卡';
 $('trainHere').textContent='全校人机'
}
function atlasTip(){
 const {house:h,floor:n}=atlasState;
 if(h&&atlasState.exterior)return '建筑外观　/　进入时返回所选楼层';
 if(h)return (n===h.count?'已选天台':('已选 '+(n+1)+' 层'))+(race?'　/　仅漫游可切换楼层':'　/　对战按楼分配位置');
 return race?(race.tour?.order===itinerary?'更换路线将结束本次打卡':'选一处地标，传送或步行前往'):'14 个漫游起点　/　32 栋楼可进入'
}
// Keep the address bar shareable. Replacing the fragment avoids a new
// browser history entry for every floor and does not re-enter the router.
function mapBookmark(value){
 const fragment='#'+value;
 if(location.hash!==fragment)history.replaceState(null,'',location.pathname+location.search+fragment)
}
function setInterior(h,n=0){
 housePanel(true);
 Object.assign(atlasState,{house:h,floor:n,since:performance.now(),exterior:false});
 if(atlas.open&&!race)mapBookmark('inside='+(featured.includes(h)?h.kind:venueOf(h))+(n?'&floor='+(n===h.count?'roof':n+1):''));
 const select=$('houseChoice');select.replaceChildren();
 for(const b of indoorVenues)if(h.kind===b.kind)select.add(new Option(b.title,String(b.id)));
 select.value=String(h.id);
 Array.from($('houseKinds').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(h.kind===featured[i].kind)));
 const picks=$('floorPicks');picks.replaceChildren();
 for(let i=0;i<=h.count;i++){
  const btn=document.createElement('button');btn.textContent=i===h.count?'天台':(i+1)+'F';
  btn.setAttribute('aria-pressed',String(i===n));
  btn.onclick=()=>{setInterior(h,i);confirmTone();picks.children[i].focus({preventScroll:true})};
  picks.append(btn)
 }
 $('districtNo').textContent='HEMING    /    '+({dorm:'学生宿舍',school:'教学科研',library:'阅读空间'})[h.kind]+'    '+h.count+' 层';
 $('placeName').textContent=h.title;
 $('visitNow').textContent=n===h.count?'登上天台':'进入 '+(n+1)+' 层';
 $('tourCampus').textContent='查看外观';$('trainHere').textContent='楼内人机';
 if(!$('visitNow').disabled)$('atlasCaption').textContent=atlasTip();
 drawAtlas()
}
$('indoorTab').onclick=()=>{setInterior(buildingAt(pos.x,pos.z)&&race?.free?buildingAt(pos.x,pos.z):featured[0]);confirmTone()};
$('outdoorTab').onclick=()=>{setPlace(atlasState.place);confirmTone()};
Array.from($('houseKinds').children).forEach((b,i)=>b.onclick=()=>{setInterior(featured[i]);confirmTone()});
$('houseChoice').onchange=e=>{setInterior(buildings[Number(e.target.value)]);confirmTone()};
function houseView(h,n,exterior=false){
 const {X,Z,lane}=h;
 const y=levelY(n);
 // Keep the preview on the actual playable floor. Panning the camera
 // does not change the subsequent position in a game or free walk.
 let p;
 if(exterior&&h.id===0)return [65,35,-177,26,9,-265,58];
 if(exterior&&h.id===1)return [11,23,101,32,9,1,60];
 if(exterior)p=facadeView(h).frame;
 else if(n===h.count)p=[X-1.02,y+2.25,Z-2.68,-X*.6,y-.88,-Z*1.2,78];
 else if(h.kind==='library')p=[.43,y+1.683,Z-1.35,.03,y+1.545,-Z*.53,80];
 else if(h.kind==='school'&&h.d>9.3&&h.w>15)p=[X-1.44,y+1.68,Z-.99,X*.45,y+1.19,lane+1.47,84];
 else if(h.kind==='dorm'&&h.d>=7.5)p=[X-1.06,y+1.7,lane+1.75,X-4.1,y+1.32,Z-1.36,86];
 else p=[X-.85,y+1.689,lane,-X*.49,y+1.44,lane+.46,81];
 const [x,z]=inWorld(h,p[0],p[2]),[tx,tz]=inWorld(h,p[3],p[5]);
 return [x,p[1],z-MID,tx,p[4],tz-MID,p[6]]
}

function insideText(b,compact=false){
 const n=levelAt(b,runner?.y??1);
 const name=compact?({library:'图书馆',dorm:'宿舍',school:'教学楼'})[b.kind]:b.title;
 return name+'  '+(n===b.count?'天台':(n+1)+'F')
}
// The inset magnifies the current floor. Only the viewer's storey is
// drawn. Sight tests for all other players remain in the combat layer.
function indoorRadar(c,b,map,scale){
 const n=levelAt(b,runner?.y??1),f=planOf(b).floors[n],[x,y]=map(b.x,b.z);
 c.save();c.translate(x,y);c.rotate(-b.yaw);c.scale(scale,scale);
 c.fillStyle='#0d2e40';c.fillRect(-b.X,-b.Z,b.w,b.d);
 for(const a of b.front)c.fillRect(a.x-a.w*.5,b.Z-.06,a.w,a.reach+.06);
 for(const p of f.parts){
  if(['slab','roof','stair','cap','portal'].includes(p.key))continue;
  const frame=['pier','buttress','glazing','divider','spine','rim','rear','sill','well'].includes(p.key);
  c.fillStyle=p.key==='sill'?cyan:frame?'#b2c4c9':'#53747f';
  const w=Math.max(.374,p.w),d=Math.max(.374,p.d);
  c.fillRect(p.x-w/2,p.z-d/2,w,d)
 }
 for(const r of b.ramps){
  c.save();c.translate(r.x,r.z);c.scale(r.sign*(f.top?-1:1),1);
  c.fillStyle='#735b37';c.fillRect(-r.length*.5,-1.02,r.length,2.04);
  c.beginPath();c.lineWidth=.278;c.strokeStyle=lemon;
  for(const j of [-1.46,0,1.46]){c.moveTo(j-.38,-.69);c.lineTo(j+.33,0);c.lineTo(j-.38,.69)}
  c.stroke();c.restore()
 }
 for(const a of f.apertures)if(a.door){
  c.fillStyle='#aaf6af';
  c.fillRect((a.axis?a.fixed:a.at)-(a.axis?.28:a.width*.5),(a.axis?a.at:a.fixed)-(a.axis?a.width*.5:.28),a.axis?.56:a.width,a.axis?a.width:.56)
 }
 c.restore()
}
