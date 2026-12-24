// Three original silhouettes share the same reach and contact timing.
const blades=[
 {name:'流火',code:'EMBER',type:'焰纹弯刃',tint:'#ff7645',shell:0xb72823,edge:0xff6321,light:0xffdf74,mount:0xe8a248,note:'鎏金护手，刀背嵌入三段赤焰。'},
 {name:'浮冰',code:'FLOE',type:'冰晶短剑',tint:'#60f6ff',shell:0x1767a5,edge:0x29ccf2,light:0xc3ffff,mount:0xcdeeff,note:'两翼悬浮，冰蓝棱面折射冷光。'},
 {name:'星蚀',code:'ECLIPSE',type:'星轨环刃',tint:'#d0a0ff',shell:0x6238af,edge:0xcb65ff,light:0xffdaff,mount:0xfebb50,note:'旋转的双环，托起一枚紫色星核。'}
];
let bladeId=clamp(Number(setting('blade','0'))||0,0,2)|0,swingTime=0,swingSide=1,forgeOpen=false;
const bladeKits=[],bladeRoot=group(hand),bladeFist=group(bladeRoot);
const lacquer=new T.MeshStandardMaterial({vertexColors:true,roughness:.315,metalness:.47,flatShading:true});
function knifeBody(i){
 const set=blades[i],{shell,edge,light,mount}=set;
 const root=new T.Group(),solid=group(root),orbit=group(root);
 function bevel(points,z,width,c,lightOn=false,b=.0014){
  const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x*.001,y*.001)));
  const geo=new T.ExtrudeGeometry(shape,{depth:width,bevelEnabled:!!b,bevelThickness:b,bevelSize:b,bevelSegments:2});
  return mesh(solid,geo,c,0,0,z-width*.5,lightOn)
 }
 const bevelPair=(poly,z,width,c,lit=false,b=.0007)=>{
  for(let s of [-1,1])bevel(poly,z*s,width,c,lit,b)
 };
 const hoop=(g,x,y,r,w,c,l=false,n=40)=>mesh(g,new T.TorusGeometry(r,w,7,n),c,x,y,0,l);
 // Octagonal hilt, threaded ferrule and an inset pommel.
 cyl(solid,ink,0,-.011,0,.023,.214,'y',8);
 for(let j=0;j<8;j++){
  const section=cyl(solid,j%2?0x243248:0x151f31,0,-.091+j*.022,0,.0243,.019,'y',9);
  section.rotation.z=.11;section.rotation.y=j*.45
 }
 for(let s of [-1,1]){
  cyl(solid,mount,0,s*.097,0,.028,.012,'y',10);
  cyl(solid,edge,0,s*.087,0,.0258,.004,'y',10,true);
  box(solid,mount,0,-.012,s*.024,.007,.141,.003)
 }
 cyl(solid,shell,0,-.112,0,.031,.022,'y',9);
 cyl(solid,ink,0,-.129,0,.028,.013,'y',9);
 hoop(solid,0,-.148,.021,.006,mount);
 const gripGuard=group(solid,0,.107);
 box(gripGuard,ink,0,0,0,.088,.041,.052).rotation.z=.14;
 if(i===0){
  bevel([[-42,105],[-23,236],[0,326],[30,379],[96,459],[65,358],[66,254],[46,143],[39,103]],0,.023,ink);
  bevelPair([[-37,120],[-15,239],[12,337],[82,437],[38,331],[29,228],[29,121]],.0124,.005,shell);
  bevelPair([[-43,111],[-29,233],[-5,320],[27,382],[96,459],[39,372],[9,312],[-12,232],[-24,148]],.015,.003,edge,true);
  bevelPair([[-41,141],[-30,234],[-5,320],[27,382],[96,459],[29,377],[1,318],[-22,230]],.0171,.001,light,true);
  bevelPair([[12,132],[27,238],[38,325],[84,435],[53,317],[56,253],[32,151]],.0165,.004,0x393142);
  for(let j=0;j<3;j++){
   const a=j*47,b=j*6;
   bevelPair([[-9+b,175+a],[2+b,207+a],[15+b,215+a],[11+b,191+a],[20+b,202+a],[15+b,179+a]],.0205,.002,j===1?light:edge,true)
  }
  for(let k=0;k<3;k++){
   let y=151+k*46,x=48+k*6;
   bevel([[x-14,y],[x+10,y+15],[x+16,y+47],[x-3,y+34]],0,.018,mount)
  }
  bevel([[-86,124],[-49,89],[-15,87],[70,125],[93,169],[38,134],[-40,107]],0,.043,mount);
  bevelPair([[-76,119],[-47,98],[-17,95],[68,130],[82,153],[37,123],[-37,104]],.023,.003,shell);
  bevel([[23,103],[61,76],[72,15],[61,-65],[38,-107],[16,-109],[35,-83],[48,-49],[54,2],[43,60]],0,.013,shell);
  bevelPair([[62,47],[69,18],[61,-59],[36,-104],[27,-105],[51,-59]],.008,.004,mount)
 }else if(i===1){
  bevel([[-29,109],[-52,245],[0,473],[52,245],[29,109]],0,.022,0x1b3460);
  for(let s of [-1,1]){
   let poly=arr=>arr.map(([x,y])=>[x*s,y]);
   bevelPair(poly([[0,152],[0,466],[38,251],[22,174]]),.013,.003,s>0?shell:0x378cbd);
   bevelPair(poly([[0,465],[52,250],[30,142],[34,249]]),.015,.004,edge,true);
   bevelPair(poly([[0,470],[54,250],[32,129],[45,251]]),.018,.001,light,true);
   bevelPair(poly([[7,165],[30,250],[3,377],[16,251]]),.017,.003,s>0?0x40acc8:0x84e9fb,true);
   bevel(poly([[29,112],[62,164],[88,264],[50,214]]),0,.016,mount);
   bevelPair(poly([[41,140],[63,174],[85,257],[53,205]]),.01,.003,shell);
   bevelPair(poly([[63,172],[82,246],[51,207]]),.013,.002,edge,true);
   bevel(poly([[0,98],[85,72],[113,108],[75,99],[30,130]]),0,.039,0x27557d);
   bevelPair(poly([[6,105],[84,78],[110,105],[74,93],[38,115]]),.022,.004,mount);
   bevelPair(poly([[16,103],[84,79],[43,103]]),.025,.002,edge,true)
  }
  bevelPair([[0,159],[-6,247],[0,418],[6,247]],.022,.001,light,true);
  orbit.position.y=.273;
  for(let side of [-1,1]){
   const crystal=mesh(orbit,new T.OctahedronGeometry(.018),light,.084*side,0,0,true);
   crystal.scale.y=2.5;crystal.rotation.z=-side*.3
  }
 }else{
  bevel([[-31,97],[-64,168],[-99,253],[-88,334],[-26,412],[80,437],[16,389],[-15,315],[-7,266],[33,148],[26,104]],0,.02,0x242143);
  bevelPair([[-58,161],[-97,254],[-86,335],[-25,410],[78,435],[-11,392],[-58,327],[-64,257]],.012,.007,shell);
  bevelPair([[-65,169],[-101,253],[-91,335],[-26,413],[84,440],[-15,401],[-76,331],[-83,259]],.016,.003,edge,true);
  bevelPair([[-89,337],[-25,414],[83,441],[-21,407],[-95,314]],.018,.002,light,true);
  bevelPair([[-12,134],[-35,215],[-57,274],[-39,339],[23,393],[-13,315],[3,266],[34,144]],.015,.004,mount);
  bevel([[-78,203],[-46,148],[74,68],[74,94],[-18,161]],0,.046,mount);
  bevelPair([[-64,184],[-42,152],[61,84],[48,109]],.024,.003,shell);
  orbit.position.set(.033,.277,0);
  hoop(orbit,0,0,.103,.009,mount);hoop(orbit,0,0,.085,.003,edge,true);
  for(let j=0;j<4;j++){
   const a=j*pi*.5,star=group(orbit,Math.cos(a)*.103,Math.sin(a)*.103);
   box(star,shell,0,0,0,.031,.031,.026).rotation.z=.785;
   box(star,light,0,0,0,.013,.013,.03,true).rotation.z=.785
  }
  const core=mesh(orbit,new T.OctahedronGeometry(.044),edge,0,0,0,true);
  core.scale.y=1.54;
  for(let s of [-1,1])box(orbit,light,0,0,s*.041,.022,.022,.006,true).rotation.z=.785
 }
 for(let side of [-1,1]){
  cyl(solid,ink,0,.118,.025*side,.041,.012,'z',8);
  cyl(solid,mount,0,.118,.032*side,.034,.008,'z',8);
  cyl(solid,shell,0,.118,.037*side,.027,.009,'z',8);
  box(solid,light,0,.118,.044*side,.02,.02,.004,true).rotation.z=.785
 }
 for(let part of [solid,orbit]){
  bake(part);
  for(let m of part.children)if(m.material===mat)m.material=lacquer
 }
 return {root,orbit,solid}
}

function glove(){
 const base=bladeFist;
 function pad(x,y,z,a,b,c,shade,rz=0){
  const p=mesh(base,new T.SphereGeometry(1,16,10),shade,x,y,z);
  p.scale.set(a,b,c);p.rotation.z=rz;return p
 }
 const knit=0x182338,leather=0x283956,stitched=0x344964;
 pad(.031,.003,-.014,.061,.086,.056,knit,-.21);
 for(let i=0;i<4;i++){
  const y=.047-i*.032,dx=i===3?.003:0;
  pad(-.022+dx,y,-.004,.022,.019,.041,knit);
  pad(-.001+dx,y-.002,.024,.041,.0176,.021,i<2?leather:knit,-.104);
  pad(-.029,y+.002,.017,.016,.013,.018,stitched)
 }
 pad(.041,.023,.031,.032,.064,.033,leather,-.41);
 pad(.009,.056,.041,.051,.022,.022,knit,.27);
 pad(.032,.053,.059,.027,.016,.007,stitched,.135);
 const arm=group(base,.069,-.035,-.014);
 arm.rotation.set(-.37,.02,.78,'YXZ');
 cyl(arm,knit,0,-.14,0,.063,.27,'y',12);
 cyl(arm,0x273d56,0,-.099,0,.072,.071,'y',12);
 cyl(arm,ink,0,-.097,0,.074,.049,'y',12);
 cyl(arm,aqua,0,-.115,0,.075,.006,'y',12,true);
 cyl(arm,ti,0,-.132,0,.076,.012,'y',12);
 mesh(arm,new T.CylinderGeometry(.076,.11,.33,12),0xbfd4df,0,-.314,0);
 for(let s of [-1,1]){
  box(arm,ink,0,-.234,s*.078,.081,.157,.025);
  for(let k=0;k<3;k++)box(arm,k===2?orange:steel,0,-.194-.032*k,s*.095,.044,.016,.012).rotation.z=.29
 }
 base.remove(arm);
 for(const part of [base,arm]){
  bake(part);for(const m of part.children)if(m.material===mat)m.material=metalMat
 }
 arm.name='wrist';base.add(arm)
}
function installBlades(){
 glove();
 for(let i=0;i<blades.length;i++){
  const set=knifeBody(i);bladeKits.push(set);bladeRoot.add(set.root);set.root.visible=false
 }
 bladeRoot.visible=false;
 const knife={...blades[bladeId],cap:1,left:1,rate:gunspec[4].interval/1000,power:gunspec[4].power,
  scatter:0,reload:1,fov:76,kick:0,reach:gunspec[4].reach,desc:'近战',model:bladeRoot,grip:bladeFist,muzzle:new T.Object3D(),cd:0};
 guns.push(knife);knife.muzzle.position.set(0,.29,0);bladeRoot.add(knife.muzzle);
 setupForge();equipBlade(bladeId)
}
function equipBlade(i){
 bladeId=i;
 Object.assign(guns[4],blades[i]);
 bladeKits.forEach((k,j)=>k.root.visible=i===j);
 for(let g of document.querySelectorAll('.previewBlade'))g.hidden=Number(g.dataset.i)!==i;
 $('bladeName').textContent=blades[i].name;$('bladeDock').setAttribute('aria-label','刀具工坊　'+blades[i].name);
 if(slot===4)select(4,true)
}
function inspectWeapon(){
 if(held||swap||reload||revive||swingTime>0)return;
 aiming=false;inspect=1.55;$('adsBtn').classList.remove('lit');
 if(slot>=4)sample('blade',.57,slot===5?.84:[.81,1.25,1.04][bladeId],slot===5?.63:.095);
 else layer(1850,600,.19,.12,0)
}
function poseKnife(){
 const k=bladeKits[bladeId],p=1-inspect/1.55;
 const f=inspect?Math.sin(Math.PI*p)**.74:0;
 const turn=clamp((p-.17)/.59);
 const roll=inspect?2*pi*turn*turn*(3-2*turn):0;
 const t=1-swingTime/.418;
 const cut=swingTime>0?Math.sin(pi*Math.pow(clamp(t),.58))**2:0;
 const wind=swingTime>0?Math.sin(clamp(t*5)*pi):0;
 const lift=swap/.235,step=Math.sin(bob)*.015*swayAmount;
 bladeRoot.position.set(.249-.063*f+.04*wind-.271*cut+step-.018*lean+.016*swingX,
  -.22+.011*Math.cos(bob*2)*swayAmount+.055*f-.053*cut-.29*lift-.041*sprint-fall+.012*swingY,
  -.645-.111*f-.137*cut+.046*lift+.014*Math.sin(age*2.7));
 bladeRoot.rotation.set(-.38+.171*f-.55*cut-.64*lift+.114*sprint+step,
  -.28+.426*f+.42*cut*swingSide+.032*swingX,
  .22+.746*f+1.07*cut-.47*wind+sprint*.27+.04*Math.sin(age*2.2),'ZXY');
 k.root.rotation.set(0,roll+.17*f,bladeId===2?-.105*f:0,'YXZ');
 bladeFist.rotation.set(.08*f,-.16+.3*f,-.38*f-.31*cut);
 k.orbit.rotation.z=bladeId===2?age*1.7+roll*.82:0;
 if(bladeId===1){k.orbit.rotation.y=age*1.95+roll;k.orbit.position.y=.255+.017*Math.sin(age*4)}
 bladeFist.visible=suit!==4;goldBlade.visible=suit===4;goldBlade.rotation.copy(bladeFist.rotation);
 solveGrip(suit===4?goldBlade:bladeFist,cut,f);
 scoped=false;bladeRoot.visible=true
}
function swipe(){
 swingTime=.418;swingSide=-swingSide;wep.cd=wep.rate;shots++;
 inspect=fireBuffer=flash=cycle=0;
 sample('swish',1.11,(slot===5?.706:[.85,1.22,.96][bladeId])*(.955+rand()*.085));
 if(slot===5)sample('blade',.39,1.24,.024);
 layer(865,197,.208,.276,.015,.21*swingSide);
 tone(144,67,.141,.12,'triangle',.023)
}
function bladeArc(c,x,y){
 if(slot<4||swingTime<=.145||swingTime>=.389)return;
 const progress=1-(swingTime-.145)/.244;
 c.save();c.translate(x,y*1.08);c.rotate(-.59);
 c.globalCompositeOperation='lighter';c.lineCap='round';
 const sweep=.74*progress;
 for(let i=0;i<3;i++){
  c.globalAlpha=Math.sin(progress*pi)*[.09,.23,.65][i];c.lineWidth=[23,7,1.8][i];
  c.strokeStyle=slot===5?rainSet.tint:blades[bladeId].tint;c.beginPath();
  c.arc(0,y*2.19,y*2.01,-1.34-sweep,-.98-sweep);c.stroke()
 }
 c.restore()
}
function visibleKnife(i){
 const obj=bladeKits[i].root.clone();obj.visible=true;obj.rotation.set(0,0,0);
 return obj
}
function heldBlade(){
 const h=new T.Group();
 for(let i=0;i<3;i++){
  const blade=visibleKnife(i);h.add(blade);blade.visible=bladeId===i
 }
 h.rotation.set(.15,-.19,.7);h.position.set(.017,-.051,-.225);h.scale.setScalar(1.26);
 return h
}

const forgeScene=new T.Scene(),forgeCam=new T.PerspectiveCamera(35,1,.01,6);
studio(forgeScene);
let forgeChoice=0,forgeSpin=0,forgeTilt=0,forgeTouched=0,forgeDrag=null;
const forgePivot=group(forgeScene),forgeModels=[];
function setupForge(){
 const slotBtn=document.createElement('button');
 slotBtn.className='slot knifeSlot';slotBtn.id='bladeDock';
 slotBtn.innerHTML='<b>05</b><span id="bladeName"></span><small>刀皮</small>';
 slotBtn.onclick=()=>openForge();
 $('slots').append(slotBtn);
 for(let i=0;i<3;i++){
  const icon=document.createElement('canvas');icon.id='knife'+i;icon.className='previewBlade';icon.dataset.i=i;icon.width=336;icon.height=128;
  slotBtn.append(icon);
  const button=document.createElement('button');button.dataset.i=i;button.style.setProperty('--tone',blades[i].tint);
  button.innerHTML='<canvas width="336" height="128" id="art'+i+'"></canvas><span>'+blades[i].name+'</span>';
  button.onclick=()=>previewKnife(i);
  $('forgeList').append(button);
  const model=visibleKnife(i);model.position.y=-.15;forgePivot.add(model);forgeModels.push(model)
 }
 $('forgeExit').onclick=()=>closeForge();
 $('forgeEquip').onclick=()=>{
  equipBlade(forgeChoice);save('blade',bladeId);
  if(net){net.blade=bladeId;roomAction('equip',{blade:bladeId})}
  chooseGun(4,true);closeForge();sample('blade',.6);tell('已装备'+blades[bladeId].name+'　'+(touchMode?'点检视翻看刀具':'按 F 检视刀具'))
 };
 const surface=$('forgeDrag');
 surface.onpointerdown=e=>{forgeDrag=e;surface.setPointerCapture(e.pointerId);forgeTouched=menuClock};
 surface.onpointermove=e=>{
  if(forgeDrag?.pointerId!==e.pointerId)return;
  forgeSpin+=(e.clientX-forgeDrag.clientX)*.014;
  forgeTilt=clamp(forgeTilt+(e.clientY-forgeDrag.clientY)*.011,-1.13,1.13);
  forgeDrag=e;forgeTouched=menuClock
 };
 surface.onlostpointercapture=()=>forgeDrag=null;
 addEventListener('keydown',e=>{
  if(!forgeOpen)return;
  if(e.code==='Escape'){closeForge();return}
  if(e.code==='ArrowLeft'||e.code==='ArrowRight')previewKnife((forgeChoice+(e.code==='ArrowLeft'?2:1))%3)
 })
}
function previewKnife(i){
 forgeChoice=i;forgeSpin=-.3;forgeTilt=.074;forgeTouched=menuClock-2.4;
 const k=blades[i];
 $('forgeTitle').textContent=k.name;
 $('forgeIndex').textContent='0'+(i+1)+'   /   '+k.code+'　'+k.type;
 $('forgeNote').textContent=k.note;
 $('forgeEquip').textContent=i===bladeId?'使用这把刀':'装备'+k.name;
 $('forge').style.setProperty('--tone',k.tint);
 forgeModels.forEach((m,j)=>m.visible=j===i);
 for(const item of $('forgeList').children)item.classList.toggle('active',Number(item.dataset.i)===i);
 sample('blade',.41,[.92,1.28,1.06][i])
}
function openForge(){
 if(state!=='menu'||!kit)return;
 unlockAudio();forgeOpen=true;previewKnife(bladeId);
 $('lobby').hidden=true;$('forge').hidden=false;$('forgeExit').focus()
}
function closeForge(){
 if(!forgeOpen)return;
 forgeOpen=false;forgeDrag=null;$('forge').hidden=true;
 if(state==='menu')$('lobby').hidden=false
}
function renderForge(dt){
 if(!forgeDrag&&menuClock-forgeTouched>1.6)forgeSpin+=dt*.72;
 const narrow=A<1.01;
 forgeCam.aspect=A;forgeCam.updateProjectionMatrix();
 forgeCam.position.set(0,0,narrow?1.76:1.32);
 forgePivot.rotation.set(forgeTilt,forgeSpin,narrow?.81:1.067,'ZXY');
 forgePivot.position.set(narrow?0:Math.min(A*.065,.198),narrow?.009:.059,0);
 forgePivot.scale.setScalar(narrow?Math.min(1.08,1.81*A):Math.min(1.27,A*.886));
 const o=forgeModels[forgeChoice].children[1];
 if(forgeChoice===2)o.rotation.z+=dt*1.27;
 if(forgeChoice===1)o.rotation.y+=dt*1.96;
 gpu.clear();gpu.render(forgeScene,forgeCam);ctx.clearRect(0,0,W,H)
}
