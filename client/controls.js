
let inSolo=false,willPlay=false,askingLock=false,lastPointer=0;
const contacts=new Map();
// A portrait launch is valid only until the next unrelated navigation.
document.addEventListener('click',()=>{if(touchMode&&willPlay&&state!=='play')willPlay=false},true);
let aimMode=setting('aimMode','toggle')==='hold'?'hold':'toggle';
const aimHint=()=>aimMode==='hold'?'按住右键开镜，Z 切换':'单击右键或按 Z 切换开镜';
function release(){
 miniState.held=false;
 rightDown=holdAim=false;
 if(ads>0){cam.fov=76;cam.updateProjectionMatrix()}
 ads=0;scoped=false;zoomScale=1;livePower=OPTICS[optic].power;
 wheelState.total=wheelState.next=0;
 held=aiming=leaderboardHeld=false;fireBuffer=horizontal=vertical=shortJump=0;keys.clear();
 contacts.clear();$('nub').style.transform='none';
 $('adsBtn').classList.remove('lit');$('duckBtn').classList.remove('lit')
}
function menu(){
 leaveCourse();
 clearDragExit();state='menu';willPlay=inSolo=detached=false;release();clearWorld();clearTraces();
 if(document.pointerLockElement)document.exitPointerLock();
 $('lobby').hidden=false;$('homePane').hidden=false;$('backdrop').hidden=$('squad').hidden=true;
 $('lobby').classList.remove('staged');
 $('mobile').hidden=true;$('nick').disabled=false;
 select(slot,true);resetPosition();age=0;cam.fov=66;cam.updateProjectionMatrix();updateMusic();refresh()
}
function soloBegin(){
 willPlay=false;
 if(race)enterCourse();
 else if(!inSolo){inSolo=true;reset();beginRound()}
 state='play';$('lobby').hidden=true;$('backdrop').hidden=true;$('mobile').hidden=!touchMode;
 $('scoreBtn').hidden=true;last=performance.now();updateMusic()
}
function resumeDuel(){
 if(!activeRound())return;
 detached=false;$('backdrop').hidden=true;$('mobile').hidden=!touchMode;$('scoreBtn').hidden=false;
 last=performance.now();release()
}
function showPause(over=false){
 const online=activeRound(),locked=net&&online;
 $('lobby').hidden=true;$('backdrop').hidden=false;$('mobile').hidden=true;
 $('changeCourse').hidden=$('retryCourse').hidden=true;
 $('badge').textContent=online?'好友房    /    '+net.code:over?'挑战结算    /    云巅竞技场':'单人挑战    /    云巅竞技场';
 $('title').textContent=online?'进入战场':over?score+' 分':'战斗暂停';
 $('msg').textContent=online?'对局实时进行，菜单中计时继续':over?'击落 '+kills+'　阵亡 '+deaths+'　命中率 '+Math.round(hits*100/(shots||1))+'%　最高连击 '+top:'已暂停计时';
 $('go').textContent=online?'进入战斗':over?'再战一局':'继续战斗';
 $('home').textContent=online?'离开房间':'返回大厅';
 $('board').hidden=!over;$('midInvite').hidden=!online;$('soloEncore').hidden=!over||!lastPersonal;
 $('notes').textContent=over?'命中核心有额外伤害。每次阵亡扣 180 分，1.8 秒后重生。':
 touchMode?'左手摇杆移动，推到底冲刺。右侧滑动瞄准，开火键也可拖动瞄准。':
 'WASD 移动　Shift 冲刺　空格跳跃　C 蹲伏\n左键开火　'+aimHint()+'　R 换弹\n1 到 6 切换　X 换镜　V 切刀　F 检视　G 表情'+(locked?'\n按住 Tab 查看战绩　Esc 释放鼠标':'');
 if(race)showCoursePause();
}
function detachDuel(){
 if(!activeRound())return;
 detached=true;release();showPause();
 if(document.pointerLockElement)document.exitPointerLock()
}
function pause(){
 if(state!=='play')return;
 if(activeRound()){detachDuel();return}
 state='pause';release();showPause();
 if(document.pointerLockElement)document.exitPointerLock()
}
let lastPersonal=null;
function endMatch(){
 const personalBest=score>Math.max(0,...board);
 lastPersonal=null;
 state='over';inSolo=false;release();board.push(score);board.sort((a,b)=>b-a);board=board.slice(0,5);
 try{localStorage.orbitFPSBoard=JSON.stringify(board)}catch{}
 if(document.pointerLockElement)document.exitPointerLock();
 showPause(true);const earned=logSolo();postRound();
 if(personalBest){
  const accuracy=Math.round(hits*100/(shots||1));
  lastPersonal={solo:true,won:true,artist:suit,stats:{suit,kills,deaths,accuracy},
   award:earned,headline:'刷新纪录',band:score+' 分',recap:'云巅竞技场   /   60 秒单人挑战',
   teamSize:'单人挑战   /   本机新高',line:'最高连击 '+top+'，这次又快了一步'};
  $('soloEncore').hidden=false;showHonours(lastPersonal,true)
 }
}
$('soloEncore').onclick=()=>{if(!net&&state==='over'&&lastPersonal)showHonours(lastPersonal,true)};
function lockFail(){
 if(!askingLock||document.pointerLockElement===canvas)return;
 askingLock=false;
 if(net&&!activeRound())return;
 if(activeRound())detachDuel();
 else{state='pause';showPause()}
 $('msg').textContent='请点继续并允许鼠标控制。若刚按过 Esc，请稍等一秒。'
}
function requestAim(){
 if(touchMode||askingLock||document.pointerLockElement)return;
 askingLock=true;
 try{canvas.requestPointerLock()?.catch(lockFail)}catch{lockFail()}
}
function start(){
 unlockAudio();document.activeElement?.blur();
 if(!net)willPlay=true;
 if(touchMode){
  if(innerHeight>innerWidth){rotatePhone();return}
  if(net)resumeDuel();else soloBegin();return
 }
 requestAim()
}
document.addEventListener('pointerlockchange',()=>{
 askingLock=false;
 if(document.pointerLockElement===canvas){
  if(activeRound())resumeDuel();else if(willPlay&&!net)soloBegin();else document.exitPointerLock()
 }else if(state==='play')pause()
});
document.addEventListener('pointerlockerror',lockFail);
$('play').onclick=$('go').onclick=start;
$('home').onclick=()=>net?leaveRoom():menu();
addEventListener('blur',()=>{if(state==='play')pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
function lookAround(dx,dy,touch=false){
 if(!Number.isFinite(dx)||!Number.isFinite(dy))return;
 let gain=(touch?.0051:.0021)*Number($('sense').value)/75;
 let focus=1-ads+ads*Number($('fine').value)/100;
 const k=gain*zoomScale*focus;
 yaw-=clamp(dx,-950,950)*k;pitch=clamp(pitch-clamp(dy,-850,850)*k,-1.46,1.46);
 if(Math.abs(yaw)>pi*100)yaw%=pi*2;
 swingX=clamp(swingX-dx*gain*4,-1,1);swingY=clamp(swingY+dy*gain*4,-1,1)
}
function fireDown(){
 if(revive)return;
 if(reload>.31&&wep.left)reload=0;
 held=true;inspect=0;fireBuffer=pressTime(wep.cd,swap,reload);view();shoot()
}
function setAim(on){
 if(slot>=4){if(on)inspectWeapon();aiming=false;return}
 if(on&&!aiming){sample('lock',.14,1.48);inspect=0}
 aiming=on;$('adsBtn').classList.toggle('lit',on)
}
const weaponChoices=()=>pools[activeRound()?net.room.pool:0];
function stepGun(direction=1){
 const a=weaponChoices();
 chooseGun(a[(Math.max(0,a.indexOf(slot))+a.length+direction)%a.length])
}
function chooseGun(i,fast=false,paired=false){
 if(!weaponChoices().includes(i)){
  if(!fast)notify('本局限用　'+weaponChoices().map(index=>guns[index].name).join(' / '),1);
  return
 }
 if(i>=4)preferredEdge=i;
 select(i,fast);
 if(fast){autoSword=paired;save('autoSword',+paired);save('gun',i);heroTween=.56;sample("lock",.26,1.04+i*.08)}
}
function canSteer(){return state==='play'&&!detached&&!revive&&!document.querySelector('dialog[open]')}
addEventListener('mousemove',e=>{
 if(touchMode)return;
 if(state==='menu'){heroX=2*e.clientX/W-1;heroY=2*e.clientY/H-1;return}
 if(!playingWithMouse())return;
 if(rightDown||e.buttons&2){
  cancelMouseAction(e);
  rightTravel+=Math.abs(e.movementX)+Math.abs(e.movementY);
  if(rightTravel>=5)protectDragExit()
 }
 if(canSteer())lookAround(e.movementX,e.movementY)
},{capture:true,passive:false});
addEventListener('keydown',e=>{
 if(honours.open||booth.open||forgeOpen||e.target.tagName==='INPUT'||document.querySelector('dialog[open]'))return;
 if(net&&!e.repeat&&['KeyG','KeyH','KeyB'].includes(e.code)&&(state==='menu'||canSteer())){reaction({KeyG:1,KeyH:2,KeyB:3}[e.code]);return}
 if(e.code==='KeyX'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&slot===3&&(state==='menu'||canSteer())){
  e.preventDefault();nextOptic();return
 }
 if(state==='menu'&&(e.code==='Digit5'||e.code==='KeyV'||e.code==='KeyF')){openForge();return}
 if(state==='menu'&&e.code==='Digit6'){chooseGun(5,true);return}
 if(state==='menu'&&/^Digit[1-4]$/.test(e.code)){chooseGun(+e.code.slice(-1)-1,true);return}
 if(state!=='play'||detached)return;
 if(e.code==='Tab'&&activeRound()){e.preventDefault();leaderboardHeld=true;return}
 if(e.code==='Escape'){clearDragExit();pause();return}
 if(e.code==='Space')e.preventDefault();
 if(e.repeat||revive)return;
 if(e.code==='KeyM'){atlasShortcut();return}
 if(race&&!race.free&&e.code==='KeyT'&&!e.ctrlKey&&!e.altKey&&!e.metaKey){race.fresh=true;enterCourse();return}
 if(e.code==='KeyZ'){
  if(playingWithMouse()&&slot<4&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
   e.preventDefault();holdAim=false;setAim(!aiming)
  }
  return
 }
 keys.add(e.code);
 if(e.code==='Space')shortJump=age+.115;
 if(e.code==='KeyE')triggerDash();
 if(e.code==='KeyF')inspectWeapon();
 if(e.code==='KeyV')chooseGun(preferredEdge);
 if(e.code==='Digit5')chooseGun(4);
 if(e.code==='Digit6')chooseGun(5);
 if(e.code==='KeyR')rack();
 if(e.code==='KeyQ'){if(weaponChoices().includes(previousGun)&&slot!==previousGun)chooseGun(previousGun);else stepGun()}
 if(/^Digit[1-4]$/.test(e.code))chooseGun(+e.code.slice(-1)-1)
});
addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='KeyM')miniState.held=false;if(e.code==='Tab')leaderboardHeld=false});
// Scope mouse shortcuts to an active game. Pointer lock reports movement
// deltas even when the cursor itself stays fixed at the screen centre.
const mouseCapture={capture:true,passive:false};
const playingWithMouse=()=>!touchMode&&state==='play'&&!detached&&document.pointerLockElement===canvas;
let rightDown=false,holdAim=false,rightTravel=0,pressedAt=0;
let exitUntil=0,exitTimer=0;
function confirmDragExit(e){
 if(performance.now()>=exitUntil)return;
 e.preventDefault();e.returnValue=true
}
function clearDragExit(){
 clearTimeout(exitTimer);exitTimer=exitUntil=0;
 removeEventListener('beforeunload',confirmDragExit)
}
function endDragWindow(){
 const rest=exitUntil-performance.now();
 if(rest>0){exitTimer=setTimeout(endDragWindow,rest+1);return}
 clearDragExit()
}
function protectDragExit(){
 // Edge can interpret an L-shaped right drag as Close tab before the
 // document gets mouseup. Keep protection briefly through a lock loss.
 exitUntil=performance.now()+900;
 if(exitTimer)return;
 addEventListener('beforeunload',confirmDragExit);
 exitTimer=setTimeout(endDragWindow,905)
}
function cancelMouseAction(e){
 if(e.cancelable)e.preventDefault();
 e.stopPropagation()
}
addEventListener('wheel',e=>{
 if(!playingWithMouse())return;
 cancelMouseAction(e);
 if(!canSteer()||e.ctrlKey||e.shiftKey||e.metaKey||e.altKey||Math.abs(e.deltaX)>=Math.abs(e.deltaY))return;
 const zoom=slot===3&&(aiming||ads>.5);
 if(!zoom&&(rightDown||e.buttons&2))return;
 const n=wheelStep(wheelState,e,performance.now(),zoom);
 if(!n)return;
 if(zoom)setOptic(clamp(optic-n,0,OPTICS.length-1));
 else stepGun(n)
},mouseCapture);
for(const type of ['contextmenu','auxclick','dragstart']){
 addEventListener(type,e=>{if(playingWithMouse())cancelMouseAction(e)},mouseCapture)
}
addEventListener('mousedown',e=>{
 if(!playingWithMouse())return;
 if(e.button!==0)cancelMouseAction(e);
 if(e.button===2&&!rightDown){
  protectDragExit();rightDown=true;pressedAt=performance.now();rightTravel=0;
  if(!canSteer())return;
  holdAim=aimMode==='hold'&&slot<4;
  setAim(holdAim||!aiming)
 }
 if(e.button===0&&canSteer())fireDown()
},mouseCapture);
addEventListener('mouseup',e=>{
 if(touchMode)return;
 if(playingWithMouse()&&e.button!==0)cancelMouseAction(e);
 if(e.button===0)held=false;
 if(e.button===2&&rightDown){
  if(rightTravel>=5||performance.now()-pressedAt>=170)protectDragExit();
  else clearDragExit();
  rightDown=false;
  if(holdAim)setAim(false);
  holdAim=false
 }
},mouseCapture);
addEventListener('pointercancel',e=>{
 if(e.pointerType==='mouse'&&playingWithMouse())release()
},mouseCapture);
async function rotatePhone(){
 try{
  if(!document.fullscreenElement)await document.documentElement.requestFullscreen();
  await window.screen.orientation.lock('landscape')
 }catch{tell('请关闭方向锁定，再将手机横放')}
}
$('rotate').onclick=rotatePhone;
if(touchMode){
 document.body.classList.add('touch');
 const pad=$('mobile');
 function stickMove(e){
  const b=$('stick').getBoundingClientRect(),x=(e.clientX-b.left)/b.width-.5,y=(e.clientY-b.top)/b.height-.5;
  const range=Math.hypot(x,y),weight=1/Math.max(.31,range),gain=stickGain(range);
  horizontal=x*gain;vertical=-y*gain;
  if(-y>.34)keys.add('ShiftLeft');else if(-y<.29)keys.delete('ShiftLeft');
  const k=b.width*.31*weight;$('nub').style.transform='translate('+x*k+'px,'+y*k+'px)'
 }
 pad.onpointerdown=e=>{
  e.preventDefault();if(state!=='play'||detached)return;
  let a=e.target.id;
  if(a==='miniPlan'&&race?.free){atlasShortcut();return}
  if(a==='pauseBtn'){pause();return}
  if(a!=='miniPlan'&&a!=='scoreBtn'&&!canSteer())return;
  if(a==='opticBtn'){nextOptic();return}
  if(a==='nub')a='stick';
  pad.setPointerCapture(e.pointerId);contacts.set(e.pointerId,{a,x:e.clientX,y:e.clientY});
  if(a==='miniPlan')atlasShortcut();
  if(a==='scoreBtn')leaderboardHeld=true;
  if(a==='stick')stickMove(e);
  if(a==='fireBtn')fireDown();
  if(a==='adsBtn')setAim(!aiming);
  if(a==='reloadBtn')rack();
  if(a==='jumpBtn')shortJump=age+.132;
  if(a==='duckBtn'){if(keys.has('KeyC'))keys.delete('KeyC');else keys.add('KeyC');$('duckBtn').classList.toggle('lit',keys.has('KeyC'))}
  if(a==='inspectBtn')inspectWeapon();
  if(a==='pulseBtn')triggerDash();
  if(a==='reactBtn')reaction();
  if(a==='nextBtn')stepGun()
 };
 pad.onpointermove=e=>{
  let p=contacts.get(e.pointerId);if(!p)return;
  if(p.a==='stick')stickMove(e);
  else if((p.a==='mobile'||p.a==='fireBtn')&&canSteer()){
   lookAround(e.clientX-p.x,e.clientY-p.y,true);p.x=e.clientX;p.y=e.clientY
  }
 };
 pad.onlostpointercapture=pad.onpointerup=pad.onpointercancel=e=>{
  let p=contacts.get(e.pointerId);
  if(p?.a==='stick'){horizontal=vertical=0;keys.delete('ShiftLeft');$('nub').style.transform='none'}
  if(p?.a==='miniPlan')miniState.held=false;
  if(p?.a==='fireBtn')held=false;if(p?.a==='scoreBtn')leaderboardHeld=false;
  contacts.delete(e.pointerId)
 };
 addEventListener('resize',()=>{
  if(innerHeight>innerWidth){if(state==='play')pause()}
  else if(willPlay&&!net&&state!=='play'){
   if(!booth.open&&!forgeOpen&&!honours.open&&!document.querySelector('dialog[open]'))soloBegin();
   else willPlay=false
  }
 })
}
