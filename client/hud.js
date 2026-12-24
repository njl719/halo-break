// Rasterize each radial falloff once on a small CPU surface. Creating the
// gradient on the display canvas can stall the first shot or first hit.
const halos=new Map();
let damageHalo=null;
function haloMask(hue,ratio=1){
 const w=192,h=hue?w:Math.max(1,Math.min(768,Math.round(w/ratio)));
 const tile=document.createElement('canvas');
 tile.width=w;tile.height=h;
 const brush=tile.getContext('2d',{willReadFrequently:true});
 const g=brush.createRadialGradient(w/2,h/2,hue?0:h*.25,w/2,h/2,hue?w*.5:w*.53);
 if(hue){
  g.addColorStop(0,hue+'ed');g.addColorStop(.25,hue+'67');g.addColorStop(1,hue+'00')
 }else{
  g.addColorStop(0,'#ff150000');g.addColorStop(1,'#ff1f11cf')
 }
 brush.fillStyle=g;brush.fillRect(0,0,w,h);
 return tile
}
function hud(dt){
 let c=ctx;c.clearRect(0,0,W,H);
 if(state==='menu')return;
 let unit=Math.min(H/800,W/1150),w=W/unit,h=H/unit,X=w/2,Y=h/2;
 c.save();c.scale(unit,unit);
 function rect(x,y,a,b,col){c.fillStyle=col;c.fillRect(x,y,a,b)}
 function line(x,y,a,b,col,d=2){c.strokeStyle=col;c.lineWidth=d;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()}
 function circle(x,y,r,col,d=0){c.beginPath();c.arc(x,y,r,0,pi*2);if(d){c.strokeStyle=col;c.lineWidth=d;c.stroke()}else{c.fillStyle=col;c.fill()}}
 function txt(s,x,y,size,col='#fff',align='left',num=false){
 c.font=num?'italic '+size+'px Impact':'bold '+size+'px "Microsoft YaHei",Arial';c.textAlign=align;c.fillStyle=col;c.shadowColor='#071026bc';c.shadowBlur=4;c.shadowOffsetY=1.5;c.fillText(s,x,y);c.shadowBlur=c.shadowOffsetY=0
 }
 function screenPos(p){let a=p.clone().project(cam);return [(1+a.x)*X,(1-a.y)*Y,a.z>0&&a.z<1]}
 function glow(x,y,r,hue){
  if(!halos.has(hue))halos.set(hue,haloMask(hue));
  c.drawImage(halos.get(hue),x-r,y-r,2*r,2*r)
 }
 for(let e of enemies){
 let [x,y,inside]=screenPos(e.core);
 if(!inside||!e.visible||x<0||x>w||y<0||y>h)continue;
 let radius=clamp(Y*e.scale/Math.max(.5,e.core.distanceTo(pos))/Math.tan(cam.fov*pi/360),4,220);
 c.globalCompositeOperation='lighter';glow(x,y,radius*.76,'#ff6521');c.globalCompositeOperation='source-over';
 let cy=y-radius*1.61-12,len=e.type===2?142:clamp(radius*2.25,36,84);
 if(!scoped||e.type===2){rect(x-len/2-2,cy-2,len+4,8,dark);rect(x-len/2,cy,len*e.hp/e.max,4,e.type===2?danger:e.type?lemon:'#fff')}
 if(e.warned){
 let f=clamp((e.due-age)/.86);
 c.strokeStyle='#ff3936';c.lineWidth=3.5;c.beginPath();c.arc(x,y,radius*1.25+8,-pi/2,2*pi*f-pi/2);c.stroke();
 txt('!',x,cy-7,25,danger,'center')
 }
 }
 bladeArc(c,X,Y);
 if(activeRound())drawTags({c,txt,rect,line,circle,screenPos,glow,X,Y,w,h});
 for(let b of bolts){
 let [x,y,z]=screenPos(b.from),[a,d,v]=screenPos(b.from.clone().lerp(b.to,clamp(.55+b.t*3)));
 if(z&&v){c.globalAlpha=clamp(1-b.t*4.9);line(x,y,a,d,danger,6);line(x,y,a,d,'#fffadd',2);c.globalAlpha=1}
 b.t+=dt
 }
 bolts=bolts.filter(b=>b.t<.21);
 for(let e of events){
 if(e.follow&&activeRound()&&e.t<.145){
  const target=net.actors.get(e.follow);
  if(target?.m.hp&&target.seen)e.p.set(target.view[0],target.view[1]-(e.crit?0:.48),target.view[2])
 }
 let [x,y,visible]=screenPos(e.p);
 if(visible&&e.kind==='shot'&&ads<.65&&slot<4){
 let p=currentMuzzle().getWorldPosition(V()).project(eye),a=(1+p.x)*X,b=(1-p.y)*Y;
 c.globalAlpha=clamp(1-e.t/.079);c.globalCompositeOperation='lighter';
 glow(a,b,slot>=2?113:68,'#ff9424');line(a,b,x,y,'#ffa845',3);line(a,b,x,y,'#fffdb2',1);c.globalCompositeOperation='source-over';
 }else if(visible&&e.kind==='hit'){
 c.globalAlpha=clamp(1-e.t*1.57);
 if(e.t<.23){glow(x,y,(e.kill?98:26)*(1-e.t*4),'#ff7324');
 for(let j=0;j<11;j++){let k=j*2.4,a=Math.cos(k),b=Math.sin(k),r=(j*6+31)*e.t*3;line(x+a*r,y+b*r,x+a*r*1.35,y+b*r*1.35,lemon,2)}}
 txt(e.value,x+30+e.t*22,y-36-e.t*67,e.kill?31:22,e.crit?lemon:'#fff','left',true)
 }
 e.t+=dt;c.globalAlpha=1
 }
 events=events.filter(e=>e.t<(e.kind==='shot'?.09:.65));
 if(scoped){
  drawSight(c,w,h,optic,livePower,1-clamp(wep.cd/wep.rate))
 }else if(ads<.85){
 let r=clamp(3+Y*dispersion()/Math.tan(cam.fov*pi/360)+kick*6+heat*5,5,58);
 for(let s of [-1,1])for(let width of [4,2]){
 let col=width===4?'#021324c0':cyan;
 line(X+r*s,Y,X+(r+8)*s,Y,col,width);line(X,Y+r*s,X,Y+(r+8)*s,col,width)
 }
 circle(X,Y,1.6,'white');if(slot===2)circle(X,Y,r,cyan,1.1)
 }
 if(!scoped&&ads>=.85){circle(X,Y,3.1,"#091420");circle(X,Y,1.95,cyan)}
 if(activeRound()&&net.hitFlash>age&&!marker)circle(X,Y,11,'#88faffba',1.4);
 if(marker>0){
  const gap=7+Math.max(0,marker-.1)*55;
  for(let i of [-1,1])for(let j of [-1,1]){
   line(X+i*gap,Y+j*gap,X+i*(gap+9),Y+j*(gap+9),'#14253dbb',5.1);
   line(X+i*gap,Y+j*gap,X+i*(gap+9),Y+j*(gap+9),perfect?lemon:'#fff',2.8)
  }
 }
 if(pain>.01){
  if(damageHalo?.ratio!==w/h)damageHalo={ratio:w/h,image:haloMask(null,w/h)};
  c.globalAlpha=pain;c.drawImage(damageHalo.image,0,0,w,h);c.globalAlpha=1
 }
 if(currentMap===SCHOOL&&!districts[SCHOOL].room.userData.landmarks){
  rect(0,0,w,h,dark);txt('正在载入全校地图…',X,Y,27,cyan,'center');c.restore();return
 }
 if(currentMap===SCHOOL&&miniState.held){fullMap(c,w,h);c.restore();return}
 // Fixed north tactical display with a rotating player indicator.
 rect(32,29,119,174,dark);
 const home=currentMap===SCHOOL&&buildingAt(pos.x,pos.z,.07);
 const rooftop=home&&levelAt(home,runner?.y??1)===home.count;
 const [mw,md]=sizes[currentMap],campus=currentMap===SCHOOL,scale=rooftop?1.46:home?5.55:campus?.956:Math.min(52/mw,79/md);
 const mx0=campus?clamp(pos.x,-mw+24,mw-24):0,mz0=campus?clamp(pos.z-MID,-md+36,md-36):0;
 const map=(x,z)=>[91+(x-mx0)*scale,116+(z-MID-mz0)*scale];
 if(campus){
  c.save();c.beginPath();c.rect(32,29,119,174);c.clip();
  const [x,y]=map(-360,MID-800);
  c.drawImage(sketchSchool(),x,y,720*scale,1600*scale)
 }
 for(let [bx,bz,bw,bd,top,base,kind] of layouts[currentMap]){
  if(campus&&(race?.free||kind==='boundary'||Math.abs(bx-mx0)>33||Math.abs(bz-MID-mz0)>45))continue;
  const [x,y]=map(bx-bw*.5,bz-bd*.5);
  const color=kind==='bridge'?'#51e7ef47':kind==='terrace'?'#317583':kind==='slope'||kind==='vault'?'#659da4':base>2?'#cfebff':'#64849e';
  rect(x,y,Math.max(1.25,bw*scale),Math.max(1.25,bd*scale),color)
 }
 if(home)indoorRadar(c,home,map,scale);
 if(currentMap===LAKE)for(const p of springs){const [x,y]=map(p.x,p.z);circle(x,y,3.63,lemon,1.63);line(x,y,x,y-p.sign*6,lemon,1.54)}
 for(let e of enemies){let [x,y]=map(e.obj.position.x,e.obj.position.z);circle(x,y,e.type===2?6:3.2,e.warned?lemon:danger)}
 for(let p of medics)if(p.g.visible){let [x,y]=map(p.g.position.x,p.g.position.z);rect(x-3,y-1,6,2,cyan);rect(x-1,y-3,2,6,cyan)}
 if(campus&&race?.tour)tourRadar(race.tour,map,line,circle);
 let [mx,my]=map(pos.x,pos.z);c.save();c.translate(mx,my);c.rotate(-yaw);c.fillStyle=activeRound()&&net.room.mode==='team'&&net.me.team?'#ff9987':cyan;c.beginPath();c.moveTo(0,-8);c.lineTo(5,5);c.lineTo(0,3);c.lineTo(-5,5);c.fill();c.restore();
 if(campus)c.restore();
 if(race){raceHUD({txt,rect,line,circle,map,screenPos,X,Y,w,h});c.restore();return}
 if(activeRound()){
  matchHud({c,txt,rect,line,circle,map,glow,X,Y,w,h});
  actionHud({c,txt,rect,line,circle,map,screenPos,X,Y,w,h})
 }else{
 rect(X-171,29,342,59,dark);rect(X-171,86,342*left/60,3,lemon);
 txt('击落 '+kills,X-145,65,19);txt('阵亡 '+deaths,X+145,65,19,'white','right');
 txt('0'+Math.floor(Math.ceil(left)/60)+':'+String(Math.ceil(left)%60).padStart(2,'0'),X,71,37,left<11?danger:lemon,'center',true);
 txt('SCORE',w-39,48,16,lemon,'right');txt(String(score).padStart(6,'0'),w-38,95,48,'white','right',true);
 if(combo>=2)txt('× '+combo+'  COMBO',w-38,129,23,lemon,'right',true);
 }
 rect(33,h-112,236,78,dark);txt('生命',51,h-68,16);txt(hero,99,h-65,38,hero<35?danger:cyan,'left',true);
 rect(51,h-54,197,7,'#425069');rect(51,h-54,197*hero/100,7,hero<35?danger:cyan);
 rect(w-312,h-132,277,98,dark);txt(wep.name+'  /  '+wep.code,w-292,h-99,17,cyan);
 if(!touchMode&&slot===3)txt('X 换镜  '+OPTICS[optic].power+'×',w-54,h-99,16,lemon,'right');
 else if(!touchMode&&slot<4&&aiming)txt('开镜',w-54,h-99,16,lemon,'right');
 if(slot>=4){txt(wep.cd>0?'收刀':touchMode?'近战':'F 检视',w-292,h-56,20,lemon);rect(w-292,h-48,82*clamp(1-wep.cd/wep.rate),3,lemon)}
 else{txt(wep.left??wep.cap,w-294,h-50,42,wep.left<4?lemon:'#fff','left',true);txt('/ '+wep.cap,w-245,h-53,18)}
 for(let i=0;i<6;i++){c.globalAlpha=weaponChoices().includes(i)?1:.29;rect(w-194+i*24,h-77,21,28,slot===i?lemon:'#384966');txt(i+1,w-183+i*24,h-56,15,i===slot?'#15223b':'#fff','center')}c.globalAlpha=1
 if((bannerEnd>age&&ads<.5&&!revive)||(revive&&!activeRound())){let text=revive?'重新部署　'+revive.toFixed(1):banner;txt(text,X,activeRound()?158:128,21,lemon,'center')}
 if(reload){txt('换弹中',X,Y+88,17,'#fff','center');rect(X-62,Y+100,124,4,dark);rect(X-62,Y+100,124*(1-reload/wep.reload),4,lemon)}
 if(streak>.01){c.globalAlpha=clamp(streak*5);txt(activeRound()?(perfect?'精准击破':'击破确认'):(perfect?'核心击破':'击落确认'),X,h-142,22,lemon,'center');c.globalAlpha=1}
 if(activeRound()&&leaderboardHeld)drawScores({c,txt,rect,line,circle,X,Y,w,h});
 if(!touchMode&&age<9&&!revive&&!leaderboardHeld&&slot<4&&!aiming&&ads<.1){
  rect(X-143,h-92,286,34,dark);
  txt(aimMode==='hold'?'按住右键开镜　Z 切换':'轻点右键，松开跟枪　或按 Z',X,h-69,17,cyan,'center')
 }
 if(!touchMode&&ads<.1&&age<9&&!revive&&!leaderboardHeld)txt(activeRound()?'E 闪步　V 切刀　F 检视　G H B 表情　R 换弹　Tab 战绩　Esc 菜单':'SHIFT 冲刺　 空格 跳跃　 C 蹲伏　 R 换弹　 F 检视　 V 切刀　 ESC 暂停',X,h-38,15,'#e5f2fb','center');
 c.restore()
}


function drawTags({c,txt,rect,line,circle,screenPos,glow,X,Y,w,h}){
 for(let e of net.actors.values()){
  const m=e.m;
  if(!e.rig.root.visible||!e.seen||!m.hp||net.lastNumber>0)continue;
  let friendly=friends(net.me,m),immune=m.shield>serverTime();
  const p=V(e.view[0],e.view[1],e.view[2]);
  let [x,y,inside]=screenPos(p.clone().add(V(0,.75,0)));
  if(!inside||x<0||x>w||y<0||y>h)continue;
  const isBlue=net.room.mode==='team'&&!m.team;
  const color=immune?'#c5eaff':isBlue?cyan:'#ff7156';
  let size=clamp(1420/Math.max(1,p.distanceTo(pos)),61,109);
  const label=(friendly?'◆ ':'▾ ')+(m.bot?'AI ':'')+m.nick+(immune?'  ◇':'');
  c.font='bold 16px "Microsoft YaHei",Arial';let textLen=c.measureText(label).width+16;
  rect(x-textLen/2,y-31,textLen,23,'#061327c9');
  txt(label,x,y-12,16,immune?'#ccefff':isBlue?cyan:'#ffdbc8','center');
  rect(x-size/2-2,y-6,size+4,9,'#10162ddd');rect(x-size/2,y-4,size*m.hp/100,5,color);
  if(visibleReaction(m))drawReaction(c,x,y-65,m.emote,1-(serverTime()-m.emoteAt)/2200);
  if(e.rig.pop>.41)glow(x,y+size*.58,18,'#ffa11e')
 }
}
function playerZone(){
 if(currentMap===SCHOOL){
  const b=buildingAt(pos.x,pos.z,.1);
  return b?insideText(b,true):schoolPlaces[nearestPlace(pos.x,pos.z)][0]
 }
 const x=pos.x,q=pos.z-MID,y=runner?.y||1;
 const dir=x<0?'A ':'B ',high=routeNames[currentMap];
 const [,d]=sizes[currentMap];
 if(runner?.flight)return '腾空';
 if(Math.abs(q)>d*.76)return q<0?'北场':'南场';
 if(currentMap===1||currentMap===3){
  if(Math.abs(q)<(currentMap===3?2.5:1.92)&&Math.abs(x)<(currentMap===3?7.3:8.4))return y>3.6?high+'上':'桥下';
 }
 if(Math.abs(x)>(currentMap===0?7.37:7.7))return dir+(y>=2.92?high:y>1.18?'坡道':'侧路');
 if(currentMap===3&&springs.some(p=>Math.hypot(x-p.x,pos.z-p.z)<2.78))return '跳台';
 return Math.abs(q)<3.14?'中路':q<0?'北巷':'南巷'
}
function matchHud({c,txt,rect,line,circle,map,glow,X,Y,w,h}){
 let n=net,r=n.room,m=n.me,teams=r.mode==='team',now=serverTime(),remaining=Math.ceil(left);
 const route=routing(n),blue='#6df1f2',scarlet='#ff8e76';
 for(let e of n.actors.values()){
  let friendly=friends(m,e.m);
  if(e.rig.root.visible&&(friendly||e.seen||e.loud>0&&age-e.loud<.9)){
   let [x,y]=map(e.view[0],e.view[2]);if(currentMap===SCHOOL&&(x<37||x>146||y<35||y>197))continue;if(friendly)rect(x-3.8,y-3.8,7.6,7.6,e.m.team?scarlet:blue);else circle(x,y,4.25,teams&&!e.m.team?blue:danger);
   const dh=feetOf(e.view)-(runner?.y??1);
   if(Math.abs(dh)>1.34){const s=Math.sign(dh);for(const d of [-1,1])line(x+d*3,y-6*s,x,y-9*s,'#eefaff',1.72)}
  }
 }
 let title=r.pool?kitNames[r.pool]:teams?'组队对抗':'个人混战',leader=sortedTeam()[0];
 rect(X-203,22,406,70,'#081526e6');
 rect(X-202,22,117,4,blue);rect(X+85,22,117,4,scarlet);
 txt(teams?'青队':'自己',X-184,66,17,blue);
 txt(teams?r.blue:m.kills,X-111,72,39,blue,'right',true);
 txt(teams?r.red:(r.leaderKills??leader.kills),X+105,72,39,scarlet,'left',true);
 txt(teams?'赤队':'最高',X+184,66,17,scarlet,'right');
 txt(String(Math.floor(remaining/60)).padStart(2,'0')+':'+String(remaining%60).padStart(2,'0'),X,70,38,left<11?danger:'#fff','center',true);
 rect(X-202,89,404*left/r.seconds,3,lemon);
 if(currentMap===SCHOOL&&r.venue){
  const h=indoorVenues[r.venue-1],inside=buildingAt(pos.x,pos.z);
  const cue=inside?insideText(inside):h.title+'　'+Math.round(Math.hypot(pos.x-h.x,pos.z-h.z))+' m';
  rect(X-157,97,314,33,dark);txt(cue,X,120,17,cyan,'center')
 }else if(currentMap===SCHOOL&&r.seconds===300){
  const zone=activeDistrict(r,now),stage=zone-r.turn;
  const until=Math.ceil((districtChanges[stage]-(now-r.began))/1000);
  const soon=until>0&&until<=12;
  const [cx,cz,name]=schoolFocus(zone+Number(soon));
  const dx=cx-pos.x,dz=cz+MID-pos.z,meters=Math.round(Math.hypot(dx,dz));
  const forward=-dx*Math.sin(yaw)-dz*Math.cos(yaw),side=dx*Math.cos(yaw)-dz*Math.sin(yaw);
  const heading=forward<-.74*meters?'后方':Math.abs(side)<meters*.38?'前方':side<0?'左侧':'右侧';
  const cue=soon?until+'s 后转场':meters>18?heading+' '+meters+' m':'集结区 '+(stage+1)+'/4';
  rect(X-143,96,286,33,dark);
  txt(name+'　'+cue,X,119,17,soon?lemon:cyan,'center')
 }else txt(teams?(m.team?'赤队':'青队')+'   /   '+title:title,X,116,15,teams?(m.team?scarlet:blue):'#ffffff','center');
 txt('击破  '+m.kills+'   /   阵亡  '+m.deaths,w-37,47,19,'#fff','right');
 let link=route.all?'好友直连 '+route.worst+' ms':(route.up?'混合连接 ':'服务器 ')+Math.round(n.ping)+' ms';
 rect(32,203,119,27,dark);
 txt(playerZone(),91,223,currentMap===SCHOOL?14:17,lemon,'center');
 txt(link,32,250,14,cyan);
 txt('房号  '+r.code,32,271,14,'#fff');
 for(let [i,f] of n.feed.entries()){
  if(age-f.at>4.8)continue;
  let a=f.a+'   '+(f.g===4?'短刀':guns[f.g].name)+(f.hit?' ◆':' ›')+'   '+f.b;
  let y=83+34*i;
  c.globalAlpha=clamp((4.8-age+f.at)*2);
  c.font='bold 16px "Microsoft YaHei",Arial';
  let span=c.measureText(a).width+27;
  rect(w-32-span,y-22,span,30,'#071323d9');rect(w-35,y-22,3,30,f.self?lemon:f.victim?danger:cyan);
  txt(a,w-45,y,16,f.self?lemon:f.victim?'#ffa497':'#fff','right');c.globalAlpha=1
 }
 if(n.receivedFrom&&pain>.035&&!revive){
  let a=Math.atan2(n.receivedFrom[0]-pos.x,pos.z-n.receivedFrom[2])+yaw;
  c.save();c.translate(X,Y);c.rotate(a);c.globalAlpha=clamp(pain*3.5);
  c.beginPath();c.arc(0,0,115,pi*1.405,pi*1.595);c.lineWidth=6;c.strokeStyle='#ff512c';c.stroke();
  c.restore()
 }
 if(n.streak>1&&age-n.killTime<3)txt(n.streak+' 连破',X,h-175,26,lemon,'center');
 if(currentMap===SCHOOL&&!leaderboardHeld&&age<13)txt(touchMode?'按住雷达看全校':'M  按住看全校',32,323,16,lemon);
 let delay=(r.began-now)/1000;
 if(delay>0&&!detached){
  // Share the muzzle flash texture with the round countdown.
  const pulse=directional.steady?0:Math.pow(delay%1,3);
  c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.23+.24*pulse;
  glow(X,Y-111,68+18*pulse,'#ff9424');c.restore();
  txt(Math.ceil(delay),X,Y-86,75,lemon,'center',true);
  txt(teams?(m.team?'你在赤队':'你在青队')+'　同队免伤':'个人混战　场上都是对手',X,Y-48,21,'white','center')
 }else if(revive){
  rect(X-200,Y-81,400,123,'#091329d9');
  txt('被 '+nameOf(m.source)+' 击破',X,Y-39,23,'#fff','center');
  txt('重新部署   '+revive.toFixed(1)+' 秒',X,Y+10,26,cyan,'center')
 }else if(m.shield>now&&!n.attacked&&delay<=0)txt('重生保护　开火解除',X,Y+137,17,cyan,'center');
 if(Date.now()-n.lastSuccess>2300)txt('网络波动　正在恢复连接',X,162,21,lemon,'center');
 else if(!remaining)txt('正在结算…',X,Y-76,27,lemon,'center');
 else if(n.members.length<2)txt('等待好友重新连接',X,156,17,lemon,'center')
}
function drawScores({txt,rect,line,X,Y}){
 const n=net,teams=n.room.mode==='team',rows=sortedTeam();
 const height=135+rows.length*43,y=Y-height/2;
 rect(X-340,y,680,height,'#06142af2');rect(X-340,y,680,3,cyan);
 txt((teams?'组队对抗':'个人混战')+'    /    房号 '+n.room.code,X-303,y+41,21,cyan);
 const columns=[-295,-234,64,166,273];
 ['#','飞行员','击破','阵亡','伤害'].forEach((v,i)=>txt(v,X+columns[i],y+83,16,'#afc9e4',i<2?'left':'right'));
 rows.forEach((m,i)=>{
  const row=y+112+i*43;
  if(m.pid===n.me.pid)rect(X-321,row-22,642,35,'#284461');
  const tint=teams?m.team?'#ff8e76':cyan:m.pid===n.me.pid?lemon:'#fff';
  [teams?i+1:placeFor(rows,m).rank,(teams?(m.team?'赤   ':'青   '):'')+(m.bot?'AI ':'')+m.nick,m.kills,m.deaths,m.damage].forEach((v,j)=>txt(v,X+columns[j],row+3,18,j<2?tint:'#fff',j<2?'left':'right'))
 })
}
