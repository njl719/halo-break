
// Interface strings from players are always inserted as text.
let toastTimer,setupAction='create',roomBusy=false;
function tell(message){
 $('toast').textContent=message;$('toast').hidden=false;
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2650)
}
function entryNotice(message){$('entryStatus').textContent=message}
function pickSuit(i,equip=true){
 if(net)return;
 suit=i;save('suit',i);dressGloves(i);
 if(equip&&i===4&&guns[5]){
  if(slot!==5){returnWeapon=slot;save('previousPrimary',slot)}
  chooseGun(5,true,true)
 }else if(equip&&i!==4&&autoSword){
  if(slot===5)chooseGun(returnWeapon,true);
  else{autoSword=false;save('autoSword',0)}
 }
 $('pilotLabel').textContent=suits[i].name;$('pilotId').textContent=suits[i].outfit||suits[i].key+'  /  '+pilotNumber(i);
 document.querySelectorAll('.skin').forEach((btn,j)=>{btn.classList.toggle('on',castIds[j]===pilotOf(i));btn.setAttribute('aria-pressed',String(castIds[j]===pilotOf(i)))});
 document.querySelectorAll('#entrySuits button').forEach((btn,j)=>btn.classList.toggle('selected',looks[j]===i));
 $('outfitDoor').setAttribute('aria-pressed',String(i===9));
 $('outfitLabel').textContent=i===9?'换回单车':'玄冕雪骑';
 showPilot()
}
for(let i=0;i<4;i++){
  let button=document.createElement('button');button.className='slot';button.setAttribute('aria-label',guns[i].name+' '+guns[i].type);
 button.innerHTML='<canvas id="gun'+i+'" width="336" height="128"></canvas><b>0'+(i+1)+'</b><span>'+guns[i].name+'</span><small>'+guns[i].code+'</small>';
 button.onclick=()=>chooseGun(i,true);$('slots').append(button);
 }
for(const i of looks){
 const selectRole=()=>{pickSuit(i);confirmTone()};
 if(i!==9){
  const skin=document.createElement('button');skin.className='skin';skin.title=suits[i].name;skin.dataset.look=i;
  skin.innerHTML='<canvas width="140" height="140" id="face'+i+'"></canvas>'+suits[i].name;
  skin.onclick=selectRole;$('skins').append(skin)
 }
 const option=document.createElement('button');option.type='button';option.dataset.look=i;
 option.textContent=i===9?'玄冕雪骑':suits[i].name;option.onclick=selectRole;$('entrySuits').append(option)
}
const galleryDoor=document.createElement('button');
galleryDoor.id='galleryDoor';galleryDoor.type='button';galleryDoor.innerHTML='<i></i>图鉴';
$('skins').append(galleryDoor);
const outfitDoor=document.createElement('button');outfitDoor.type='button';outfitDoor.id='outfitDoor';
outfitDoor.title='鹈骑换装';outfitDoor.innerHTML='<canvas id="face9" width="140" height="140"></canvas><span id="outfitLabel">玄冕雪骑</span>';
outfitDoor.onclick=()=>{pickSuit(suit===9?8:9);confirmTone()};$('skins').append(outfitDoor);
function setMode(mode){
 teamMode=mode;
 $('modeTeam').classList.toggle('selected',mode==='team');
 $('modeFfa').classList.toggle('selected',mode==='ffa')
}
function roomDialog(create,code='',training=false){
 if(net||state!=='menu')return;
 setupAction=create?'create':'join';
 $('setupTitle').textContent=create?'创建好友房':code?'收到好友邀请':'加入好友房';
 $('chooseMode').hidden=!create;$('roomField').hidden=create;
 $('roomInput').value=code;$('roomInput').required=!create;
 $('entryNick').value=$('nick').value;
 $('fastLink').checked=!!window.RTCPeerConnection&&setting('direct','1')==='1';
 $('fastLink').disabled=!window.RTCPeerConnection;
 $('confirmRoom').textContent=create?'创建房间':code?'接受邀请并加入':'加入房间';
 prepareSetup(training?'practice':setupAction);$('setup').showModal();$('setup').scrollTop=$('setupScroll').scrollTop=0;
 if(!create&&!code)$('roomInput').focus();
 else $('confirmRoom').focus({preventScroll:true})
}
function readInvite(){
 const params=new URLSearchParams(location.hash.slice(1));
 const code=params.get('room')?.toUpperCase(),build=readRecipe(params.get('run'));
 if(!net&&state==='menu'&&booth.open)closeShowcase();
 if(!net&&state==='menu'&&honours.preview)hideHonours(false);
 const feature=params.get('victory')?.toUpperCase();
 const dancer=looks.find(k=>suits[k].key===feature);
 if(!net&&state==='menu'&&dancer&&!forgeOpen){
  if(atlas.open)closeAtlas();
  showPreview(dancer,false);return
 }
 const focus=params.get('hero')?.toUpperCase(),id=looks.find(k=>suits[k].key===focus)??-1;
 if(!net&&state==='menu'&&params.has('inside')){
  const tag=params.get('inside'),h=featured.find(b=>b.kind===tag)||indoorVenues[Number(tag)-1]||featured[0];
  if(!atlas.open)openAtlas(0);setInterior(h,params.get('floor')==='roof'?h.count:clamp((Number(params.get('floor'))|0)-1,0,h.count));return
 }
 if(!net&&state==='menu'&&params.has('gis')){if(!atlas.open)openAtlas(5);enterSurvey(params.get('gis'));return}
 if(!net&&state==='menu'&&params.has('campus')){openAtlas(clamp(parseInt(params.get('campus'))||0,0,schoolPlaces.length-1));return}
 if(!net&&state==='menu'&&/^[0-4]$/.test(params.get('parkour')||'')){openCourses(Number(params.get('parkour')));return}
 if(!net&&state==='menu'&&code&&/^[A-Z2-9]{7}$/.test(code))roomDialog(false,code);
 else if(!net&&state==='menu'&&!forgeOpen&&(focus==='CAST'||id>=0)){
  openShowcase();
  const zone=Number(params.get('map'));
  if(Number.isInteger(zone)&&zone>=0&&zone<mapNames.length){
   selectArena(zone);$('switchZone').textContent=mapNames[currentMap]
  }
  if(id>=0)chooseActor(id);
  else{
   const shows=params.get('looks')||'';
   const view=/^[4-9]{2,5}$/.test(shows)?[...shows].map(Number):[];
   if(view.length&&new Set(view.map(pilotOf)).size===view.length)startLineup(view);
   else startLineup(newCast)
  }
 }
 else if(build&&!net&&state==='menu'){roomDialog(true);preset(build);$('setupTitle').textContent='好友玩法　/　创建新房';$('workshop').open=true}
}
$('setup').addEventListener('cancel',e=>{if(queued)e.preventDefault()});
$('setup').addEventListener('close',()=>{if(!net&&location.hash)history.replaceState(null,'',location.pathname)});
$('entry').onsubmit=e=>{e.preventDefault();if(setupAction==='settings')saveRoomOptions();else enterRoom(setupAction!=='join')};
$('modeTeam').onclick=()=>setMode('team');$('modeFfa').onclick=()=>setMode('ffa');
$('roomInput').oninput=e=>{e.target.value=e.target.value.toUpperCase().replace(/[^A-Z2-9]/g,'').slice(0,7)};
$('roomInput').addEventListener('paste',e=>{
 let code=e.clipboardData?.getData('text')?.match(/#room=([A-Z2-9]{7})/i);
 if(code){e.preventDefault();$('roomInput').value=code[1].toUpperCase()}
});
$('create').onclick=()=>roomDialog(true);
$('join').onclick=()=>roomDialog(false);
$('help').onclick=()=>$('how').showModal();
$('settings').onclick=$('pauseSettings').onclick=()=>$('settingsPanel').showModal();
for(let el of document.querySelectorAll('[data-close]'))el.onclick=()=>{if(!queued)el.closest('dialog').close()};
for(let d of document.querySelectorAll('dialog'))d.addEventListener('click',ev=>{
 if(ev.target===d&&!queued){
  const b=d.getBoundingClientRect();if(ev.clientX<b.x||ev.clientY<b.y||ev.clientX>b.right||ev.clientY>b.bottom)d.close()
 }
});
$('leave').onclick=()=>leaveRoom();
async function inviteFriends(){
 if(!net)return;
 const url=roomURL(net.code);
 try{await navigator.clipboard.writeText(url);tell('邀请链接已复制，发给好友就能进房')}
 catch{$('shareText').value=url;$('sharePanel').showModal();$('shareText').select()}
}
$('invite').onclick=$('midInvite').onclick=inviteFriends;
$('readyMark').onclick=()=>roomAction('ready',{ready:!net.me.ready});
$('blueTeam').onclick=()=>{if(net.me.team!==0)roomAction('team',{team:0})};
$('redTeam').onclick=()=>{if(net.me.team!==1)roomAction('team',{team:1})};
$('launch').onclick=()=>roomAction('start');
function matchResults(n){
 return [...(n.results||n.members)].sort((a,b)=>b.kills-a.kills||b.damage-a.damage||a.deaths-b.deaths||a.joined-b.joined)
}
function outcome(n){
 let rows=matchResults(n),r={...n.room};
 if(n.results){r.blue=0;r.red=0;for(let m of rows)r[m.team?'red':'blue']+=m.kills}
 if(r.mode==='team'){
  let head=r.blue===r.red?'平局':r.blue>r.red?'青队获胜':'赤队获胜';
  return head+'　'+r.blue+' : '+r.red
 }
 const k=rows[0]?.kills||0;
 if(!k)return '平局　0 击破';
 return rows.filter(a=>a.kills===k).length>1?'并列第一　'+k+' 击破':rows[0].nick+' 获胜'
}
function results(n){
 $('roundName').textContent=outcome(n);
 $('results').replaceChildren();
 for(let m of matchResults(n)){
  let row=document.createElement('tr');
  if(m.pid===n.me.pid)row.className='self';
  for(let v of [n.room.mode==='team'?m.team?'赤队':'青队':'个人',(m.bot?'[AI] ':'')+m.nick+(suits[m.suit]?' / '+suits[m.suit].name:''),m.kills,m.deaths,m.damage]){
   let cell=document.createElement('td');cell.textContent=v;row.append(cell)
  }
  $('results').append(row)
 }
 preparePoll(n);$('result').showModal()
}
$('roomScore').onclick=()=>results(net);
function playerRow(n,m){
 const row=document.createElement('div');row.className='player';
 if(!m){
  row.classList.add('empty');row.textContent='等待加入';return row
 }
 const mine=m.pid===n.me.pid;
 if(mine)row.classList.add('mine');
 let icon=document.createElement('canvas');icon.width=icon.height=96;icon.getContext('2d').drawImage($('face'+m.suit),0,0,96,96);
 let name=document.createElement('b'),tag=document.createElement('span');
 name.textContent=m.nick+(mine?' (我)':'');name.title=name.textContent;
 if(m.bot)row.classList.add('bot');
 tag.textContent=m.bot?'AI '+difficultyNames[n.room.difficulty]:m.pid===n.room.host?'房主':m.ready?'已准备':n.room.turn?m.kills+' 击破':'待准备';
 if(tag.textContent==='待准备')tag.className='wait';
 row.append(icon,name,tag);return row
}
function drawRoom(n){
 const r=n.room,m=n.me,all=n.members,host=hostNow(),teams=r.mode==='team',finished=r.turn>0;
 const route=routing(n);
 $('ping').textContent=route.up?'直连 '+route.up+'/'+route.total+'　'+route.worst+' ms':'服务器 '+Math.round(n.ping)+' ms';
 const key=JSON.stringify([r.pool,r.venue,r.seconds,r.supply,r.curve,r.mapId,r.target,r.difficulty,r.host,r.turn,r.blue,r.red,r.report,...all.map(a=>[a.pid,a.team,a.nick,a.ready,a.suit,a.kills])]);
 if(n.renderKey===key)return;
 n.renderKey=key;
 $('lobby').hidden=forgeOpen||honours.open;$('lobby').classList.add('staged');$('homePane').hidden=true;$('squad').hidden=false;
 $('roomCode').textContent=r.code;
 const npc=all.filter(m=>m.bot).length;
 $('roomType').textContent=mapNames[r.mapId]+(r.venue?'　'+indoorVenues[r.venue-1].title:'')+'   /   '+(all.length-npc)+' 真人'+(npc?' + '+npc+' 人机':'')+'  /  '+r.seconds+' 秒'+(r.pool?'  /  '+kitNames[r.pool]:'');
 $('rulesBtn').hidden=!host;
 $('rulesBtn').textContent=r.target?'调整补位':'地图与补位';
 $('roomTitle').textContent=finished?outcome(n):teams?'组队大厅':'混战大厅';
 $('teamBar').hidden=!teams;
 $('blueTeam').classList.toggle('active',!m.team);$('redTeam').classList.toggle('active',!!m.team);
 $('blueTeam').textContent=!m.team?'✓ 青队':'加入青队';$('redTeam').textContent=m.team?'✓ 赤队':'加入赤队';
 let blue=all.filter(a=>!a.team),red=all.filter(a=>a.team),population=all.length;
 const roster=$('roster');roster.replaceChildren();
 for(let i=0;i<LIMIT;i++)roster.append(playerRow(n,teams?(i%2?red:blue)[Math.floor(i/2)]:all[i]));
 const canStart=population>=2&&(!teams||blue.length&&red.length);
 $('launch').hidden=!host;$('launch').disabled=!canStart;$('launch').textContent=finished?'再来一局':'开始对战';
 $('readyMark').hidden=host;$('readyMark').textContent=m.ready?'取消准备':'准备';
 $('roomScore').hidden=!finished;
 $('roomInfo').textContent=population<2?'邀请好友，或点「地图与补位」添加机器人':!canStart?'两队都要有玩家':!host?'等待房主开始':all.some(a=>!a.bot&&a.pid!==m.pid&&!a.ready)?'有玩家尚未准备，房主可直接开始':'全员就绪';
}
function updateSettings(){
 $('music').textContent='大厅与胜利音乐　'+(musicOn?'开':'关');
 $('sound').textContent='全部声音　'+(muted?'关':'开');
 if(master)master.gain.setTargetAtTime(muted?0:Number($('volume').value)/100,ac.currentTime,.022);
 updateMusic()
}
$('sound').onclick=()=>{initSound();muted=!muted;save('mute',+muted);updateSettings();confirmTone()};
$('music').onclick=()=>{initSound();musicOn=!musicOn;save('music',+musicOn);updateSettings()};
for(let name of ['sense','fine','volume']){
 const input=$(name);input.value=setting(name,input.value);
 input.oninput=()=>{save(name,input.value);$(name+'Text').textContent=input.value;updateSettings()};
 input.oninput()
}
$('headphones').checked=useHeadphones;
$('headphones').onchange=()=>{useHeadphones=$('headphones').checked;save('headphones',+useHeadphones);confirmTone()};
$('adaptive').checked=setting('adapt','1')!=='0';
$('adaptive').onchange=()=>{save('adapt',+$('adaptive').checked);adaptiveRatio=1;resize()};
$('aimOptions').hidden=$('aimAdvice').hidden=touchMode;
$('aimMode').value=aimMode;
$('aimMode').onchange=()=>{
 aimMode=$('aimMode').value==='hold'?'hold':'toggle';save('aimMode',aimMode);
 if(!$('backdrop').hidden&&state!=='over')showPause()
};
$('quality').value=setting('quality',touchMode?'1':'1.5');
$('quality').onchange=()=>{save('quality',$('quality').value);adaptiveRatio=1;resize()};
$('reloadPage').onclick=()=>location.reload();
let prevDraw=-1;
function frame(now){
 requestAnimationFrame(frame);
 if(taps.size&&(state!=='menu'||!booth.open&&($('lobby').hidden||document.querySelector('dialog[open]'))))stopGesture();
 if(document.hidden&&!activeRound())return;
 // A fixed 22 ms threshold skips every other refresh on a 60 Hz panel.
 // Preserve native cadence on everyday displays and cap duplicate work
 // on very fast panels. Recording samples the canvas separately at 30 Hz.
 if(state==='menu'){
  const live=booth.open||honours.running||cinema.playing||taps.size||forgeOpen||heroTween>.01;
  const minInterval=touchMode?9.9:live?5.55:9.9;
  if(now-prevDraw<minInterval&&!booth.want)return
 }
 prevDraw=now;
 let dt=clamp((now-last)/1000,0,.12);last=now;
 pixelBudget(dt);
 if(state==='play'){
  if(activeRound())advanceDuel(dt);else if(race)runRace(dt);else advance(dt)
 }else if(state==='menu'){
  menuClock+=dt;age=menuClock;
  cam.position.set(.12,3.45,1.1);
  cam.rotation.set(.112,.11+.05*Math.sin(menuClock*.22),0,'YXZ');
  cam.userData.sky.position.copy(cam.position)
 }else dt=0;
 if(document.hidden)return;
 if($('schoolAtlas').open){renderAtlas(dt);return}
 if(booth.open&&state==='menu'){renderShowcase(dt);return}
 if(honours.open&&state==='menu'){if(cinema.playing)renderReplay(dt);else renderHonours(dt);return}
 if(forgeOpen&&state==='menu'){renderForge(dt);return}
 pose(dt);animateArena(age,dt);debris(dt);motionCore(dt);
 if(activeRound()&&left&&!net.lastNumber)recordFrame(net,serverTime());
 gpu.clear();gpu.render(world,cam);
 if(state==='menu')renderPilot(dt);
 else if(!scoped&&!revive){gpu.clearDepth();gpu.render(hand,eye)}
 hud(dt)
}
async function boot(){
 try{
  await loadCast();
  $('progress').style.setProperty('--loaded','1');
  $('progress').textContent='正在装配武器';
  kit=true;registerCore();registerArenas();installBlades();installRain();thumbnails();pickSuit(suit,false);slot=clamp(Number(setting('gun',suit===4?'5':'0'))||0,0,5)|0;if(slot>=4)preferredEdge=slot;
  menu();$('loading').hidden=true;requestAnimationFrame(frame);
  window.addEventListener('hashchange',readInvite);readInvite();
  if(window.requestIdleCallback)requestIdleCallback(prepareLaugh,{timeout:1100});else setTimeout(prepareLaugh,180)
 }catch(error){
  console.error(error);$('progress').textContent='装备加载失败，请检查网络后重试';$('reloadPage').hidden=false
 }
}
wireShowcase();boot()
