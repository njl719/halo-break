// A quota includes all active players. The server derives which slots to fill.
let rules={mapId:0,target:0,difficulty:1,seconds:120,pool:0,supply:1,curve:0};
const presetRules=[
 {mode:'ffa',mapId:1,target:4,difficulty:0,seconds:30,pool:2,supply:1,curve:1},
 {mode:'ffa',mapId:0,target:4,difficulty:1,seconds:60,pool:1,supply:0,curve:0},
 {mode:'team',mapId:2,target:6,difficulty:1,seconds:120,pool:3,supply:1,curve:0},
 {mode:'team',mapId:3,target:6,difficulty:1,seconds:120,pool:0,supply:1,curve:0}
];
function preset(value){
 const {mode,...rest}=value;
 if(setupAction!=='settings')setMode(mode);
 rules={...rest};
 if(setupAction==='practice')rules.target=Math.max(2,rules.target);
 populateRules();confirmTone()
}
function recipeURL(fields){return location.origin+'/#run='+recipe(fields)}
async function copyValue(text,feedback,dialog=false){
 try{await navigator.clipboard.writeText(text);if(dialog)$('buildHint').textContent=feedback;else tell(feedback)}
 catch{$('shareText').value=text;$('sharePanel').showModal();$('shareText').select()}
}
$('workshopBtn').onclick=()=>{roomDialog(true);$('workshop').open=true;$('workshop').scrollIntoView({block:'nearest'})};
$('warmup').onclick=()=>{
 if(queued||net||state!=='menu')return;
 roomDialog(true,'',true);preset({mode:'ffa',mapId:0,target:3,difficulty:0,seconds:30,pool:0,supply:1,curve:1});
 $('setupTitle').textContent='快速热身';$('entry').requestSubmit()
};
for(const bt of document.querySelectorAll('[data-kit]'))bt.onclick=()=>{
 const i=Number(bt.dataset.kit);
 preset(presetRules[i]);if(i===1&&!net)pickSuit(4)
};
Array.from($('clocks').children).forEach((b,i)=>b.onclick=()=>{rules.seconds=durations[i];populateRules();confirmTone()});
$('arsenal').onchange=e=>{rules.pool=Number(e.target.value);populateRules()};
$('enableDrops').onchange=e=>{rules.supply=+e.target.checked;populateRules()};
$('dynamicLevel').onchange=e=>{rules.curve=+e.target.checked;populateRules()};
$('sendBuild').onclick=()=>copyValue(recipeURL({mode:net?.room.mode||teamMode,...rules}),'已复制本套玩法。好友可用它创建新房间。',true);
function prepareVenues(){
 const select=$('venueChoice');
 if(select.options.length)return;
 select.add(new Option('全校轮换',0));
 for(const [i,name] of ['图书馆','教学楼','宿舍楼'].entries()){
  const g=document.createElement('optgroup');g.label=name;
  for(const h of indoorVenues.filter(h=>h.kind===featured[i].kind))
   g.append(new Option(h.title+'　'+h.count+' 层',String(venueOf(h))));
  select.append(g)
 }
 select.onchange=()=>{rules.venue=Number(select.value);populateRules();confirmTone()}
}
function populateRules(){
 const {target,difficulty,mapId}=rules;
 const practice=setupAction==='practice';
 const [w,d]=sizes[mapId];
 $('mapGuide').textContent=(2*w)+' × '+(2*d)+' m　'+arenaTips[mapId];
 $('venueLine').hidden=mapId!==SCHOOL;
 if(mapId===SCHOOL){
  prepareVenues();$('venueChoice').value=String(rules.venue||0);
  if(rules.venue)$('mapGuide').textContent='楼内开局　/　可出楼探索全校，补给在一层走廊';
  universityModel().catch(()=>{});fixtureLibrary().catch(()=>{})
 }else rules.venue=0;
 if(mapId===LAKE)campusModels().catch(()=>{});
 $('arsenal').value=String(rules.pool);$('enableDrops').checked=!!rules.supply;$('dynamicLevel').checked=!!rules.curve;
 $('curveLine').hidden=!target;
 $('kitSummary').textContent=rules.seconds+' 秒 / '+kitNames[rules.pool]+(rules.supply?' / 补给':'')+(rules.curve&&target?' / 自适应':'');
 $('buildHint').textContent='好友打开后可按同一规则开新房。一起玩请在房间里复制邀请链接。';
 Array.from($('clocks').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(durations[i]===rules.seconds)));
 $('lessBots').disabled=target<=(practice?2:0);
 $('moreBots').disabled=target>=LIMIT;
 $('population').textContent=target?'补至 '+target+' 人':'关闭';
 $('levelLine').hidden=!target;
 const human=net?.members.filter(m=>!m.bot).length||1;
 const ai=Math.max(0,target-human);
 const desc=['反应较慢，适合熟悉地图','会绕掩体、横移和点射','反应快，走位更积极'][difficulty];
 $('fillNote').textContent=target?'当前 '+human+' 名真人，补入 '+ai+' 名机器人。'+desc+'。好友加入会自动让位。':'仅限真人。点击 ＋ 增加机器人，好友加入时自动让位。';
 for(const bt of $('mapChoices').children){
  const on=Number(bt.dataset.arena)===mapId;
  bt.classList.toggle('selected',on);bt.setAttribute('aria-pressed',String(on))
 }
 for(const bt of $('difficulties').children){
  const on=Number(bt.dataset.level)===difficulty;
  bt.classList.toggle('selected',on);bt.setAttribute('aria-pressed',String(on))
 }
}
for(let item of $('mapChoices').children)item.onclick=()=>{rules.mapId=Number(item.dataset.arena);populateRules();confirmTone()};
for(let item of $('difficulties').children)item.onclick=()=>{rules.difficulty=Number(item.dataset.level);populateRules();confirmTone()};
$('moreBots').onclick=()=>{rules.target=clamp(rules.target+1,2,LIMIT);populateRules();confirmTone()};
$('lessBots').onclick=()=>{rules.target=rules.target===2&&setupAction!=='practice'?0:Math.max(2,rules.target-1);populateRules();confirmTone()};
function prepareSetup(kind){
 const practice=kind==='practice',edit=kind==='settings',join=kind==='join';
 const prev=net?.room;
 setupAction=kind;
 const initial=(key,def,min,max)=>clamp(Number(setting(key,String(def)))||0,min,max)|0;
 $('workshop').open=false;
 rules=edit?{venue:prev.venue||0,target:prev.target,mapId:prev.mapId,difficulty:prev.difficulty,seconds:prev.seconds,pool:prev.pool,supply:prev.supply,curve:prev.curve}:{
  seconds:practice?60:120,pool:0,supply:1,curve:+practice,
  target:practice?initial('fill',4,2,LIMIT):0,mapId:initial('area',practice?SCHOOL:0,0,mapNames.length-1),difficulty:initial('difficulty',practice?0:1,0,2)};
 $('setup').classList.toggle('customize',!join);
 $('setup').classList.toggle('editing',edit);
 $('rulePanel').hidden=join;
 $('roomField').hidden=!join;$('roomInput').required=join;
 $('chooseMode').hidden=edit||join;
 for(let id of ['directField','directInfo'])$(id).hidden=edit||practice;
 $('nickField').hidden=$('suitField').hidden=edit;
 $('entryNick').required=!edit;
 if(edit||practice){
  $('setupTitle').textContent=edit?'地图与补位':'人机练习';
  $('confirmRoom').textContent=edit?'应用设置':'开始练习'
 }
 if(practice){setMode(setting('trainingMode','ffa')==='team'?'team':'ffa');$('fastLink').checked=false}
 if(!join)populateRules();
 entryNotice('')
}
function rememberSetup(){
 save('area',rules.mapId);save('difficulty',rules.difficulty);
 if(rules.target)save('fill',rules.target);
 if(setupAction==='practice')save('trainingMode',teamMode)
}
$('botPractice').onclick=()=>roomDialog(true,'',true);
$('rulesBtn').onclick=()=>{
 if(!net||!hostNow()||net.playing)return;
 prepareSetup('settings');$('setup').showModal();$('setupScroll').scrollTop=0
};
async function saveRoomOptions(){
 if(queued||!net||net.action)return;
 if(!hostNow()){entryNotice('只有房主可以修改');return}
 queued=true;$('confirmRoom').disabled=true;
 try{
  const n=net;
  await roomAction('settings',rules);
  if(n!==net)return;
  if(Object.keys(rules).every(k=>rules[k]===n.room[k])){
   rememberSetup();$('setup').close();confirmTone();tell('房间已更新　'+mapNames[rules.mapId])
  }else entryNotice('设置没有生效，请确认房主身份和对局状态')
 }finally{queued=false;$('confirmRoom').disabled=false}
}
