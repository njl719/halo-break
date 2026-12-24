import {ranks,stamps,assignments,dayIndex,rankAt,readProfile,reward,adjudicate,placeFor,frozenRows,roundKey} from '../shared/journey.mjs';
function readJourney(){
 try{return readProfile(JSON.parse(setting('profile','{}')))}catch{return readProfile({})}
}
let profile=readJourney();
function collectXP(key,s){
 const out=reward(readJourney(),key,s);
 profile=out.profile;save('profile',JSON.stringify(profile));return out
}
function logSolo(){
 const out=collectXP('solo-'+Date.now(),{suit,seconds:60,solo:true,map:0,kills,deaths,damage:0,blades:0,chain:0,deficit:0,won:false});
 $('notes').textContent+='　生涯 +'+out.gain+' XP';return out
}
function viewProfile(){
 profile=readJourney();
 const p=profile,r=rankAt(p.xp);
 $('levelCode').textContent='LV.'+String(r.level).padStart(2,'0')+'　 /　'+p.xp+' XP';
 $('levelName').textContent=r.name;
 $('levelMeter').value=r.next?100*(p.xp-r.base)/(r.next-r.base):100;
 $('levelNext').textContent=r.next?'还差 '+(r.next-p.xp)+' XP 升至「'+ranks[r.level]+'」':'已抵达最高等级';
 const data=[[p.rounds,'完赛'],[p.wins,'对战获胜'],[p.frags,'击破与击落'],[p.chain,'对战连破']];
 $('recordTotals').replaceChildren();
 for(const [v,name] of data){
  const o=document.createElement('div'),b=document.createElement('b');b.textContent=v;
  o.append(b,name);$('recordTotals').append(o)
 }
 const [name,count]=assignments[p.day%assignments.length];
 $('taskName').textContent=name;$('taskCount').textContent=p.daily>=count?'完成　+50 XP':p.daily+' / '+count+'　+50 XP';
 $('titles').replaceChildren();
 for(const [name,info,check] of stamps){
  const b=document.createElement('button'),i=document.createElement('span'),s=document.createElement('small');
  b.disabled=!check(p);b.setAttribute('aria-pressed',String(name===p.title));
  i.textContent=(p.title===name?'✓ ':'')+name;s.textContent=info;
  b.append(i,s);b.onclick=()=>{const x=readJourney();if(!check(x))return;x.title=name;save('profile',JSON.stringify(x));viewProfile();confirmTone()};
  $('titles').append(b)
 }
 if(!$('career').open){$('career').showModal();$('career').scrollTop=0}
}
$('openCareer').onclick=$('viewCareer').onclick=viewProfile;
function preparePoll(n){
 const r=n.room,me=matchResults(n).find(m=>m.pid===n.me.pid);
 $('watchAgain').hidden=honours.open||!n.final;
 $('poll').hidden=!me||!r.turn||me.joined>r.ends;
 $('topics').replaceChildren();
 const sent=r.noted>=r.turn;
 $('pollInfo').textContent=sent?'已记录，感谢反馈！':'自愿反馈，每局一次。点击即提交，只按日期和选项统计票数。';
 for(let i=0;i<opinions.length;i++){
  const btn=document.createElement('button');btn.disabled=sent;
  btn.textContent=i?'改善'+opinions[i]:opinions[i];
  btn.onclick=async()=>{
   if(n!==net||n.action||n.playing||r.turn!==n.turn||n.room.noted>=r.turn)return;
   for(let el of $('topics').children)el.disabled=true;
   $('pollInfo').textContent='正在提交…';
   await roomAction('note',{topic:i});
   if(net!==n||n.playing||n.turn!==r.turn)return;
   if(n.room.noted>=r.turn){btn.className='noted';$('pollInfo').textContent='已记录，感谢反馈！'}
   else{preparePoll(n);$('pollInfo').textContent='本次未确认，可再试一次'}
  };
  $('topics').append(btn)
 }
}
const honours={open:false,t:0,star:null,capture:false,preview:false,running:false};
// Preserve the local highlights across a same-tab refresh without persisting
// names, invite codes, or other players' data. Scores always come from the room.
function recallRun(n){
 try{
  const v=JSON.parse(sessionStorage.getItem('orbit.lastFinish'));
  return v?.round===roundKey(n.room)&&v.player===n.me.pid?v:null
 }catch{return null}
}
function rememberRun(n,award){
 const best=n.largestChain||0,blades=n.bladeKills||0,crit=n.critKills||0,trail=n.deficit||0;
 const signature=[best,blades,crit,trail].join('.');
 if(!award&&n.lastMemo===signature)return;
 n.lastMemo=signature;
 try{
  const value={round:roundKey(n.room),player:n.me.pid,best,blades,crit,trail};
  if(award)value.receipt={gain:award.gain,fresh:award.fresh,cleared:award.cleared};
  sessionStorage.setItem('orbit.lastFinish',JSON.stringify(value))
 }catch{}
}
function restoreRun(n){
 const prior=recallRun(n);
 if(!prior)return null;
 for(const [key,field] of [['largestChain','best'],['bladeKills','blades'],['critKills','crit'],['deficit','trail']]){
  const value=prior[field];
  if(Number.isSafeInteger(value)&&value>=0&&value<=10000)n[key]=Math.max(n[key]||0,value)
 }
 return prior.receipt
}
function summaryFor(n){
 let rules=n.room;try{rules=JSON.parse(n.room.lastRule)||rules}catch{}
 const rows=matchResults(n),result=adjudicate(rules.mode,rows,n.me.pid),{me,teams,tied,won,tally,top,margin}=result;
 if(!me)return null;
 const bots=rows.filter(m=>m.bot).length,receipt=restoreRun(n);
 const stats={kills:me.kills,deaths:me.deaths,damage:me.damage,suit:me.suit??suit,map:rules.mapId,
  seconds:rules.seconds,won,chain:n.largestChain||0,blades:n.bladeKills||0,deficit:n.deficit||0,bots};
 const award=collectXP(roundKey(n.room),stats);
 const restored=award.gain===0;
 if(!restored)rememberRun(n,award);
 else if(Number.isSafeInteger(receipt?.gain)&&receipt.gain>0&&Array.isArray(receipt.fresh)){
  award.gain=receipt.gain;award.fresh=receipt.fresh;award.cleared=!!receipt.cleared
 }
 const placement=placeFor(rows,me),spot=spotlight(result,rows);
 const k=stats.suit,comeback=won&&stats.deficit>=2;
 const headline=won?(comeback?'逆风取胜':teams?'团队胜利':'独占鳌头'):tied?(teams||!top?'平分秋色':'并列第一'):'再战一局';
 const band=teams?(me.team?'赤队':'青队')+'　'+tally[me.team]+' : '+tally[1-me.team]:(!top?'全场平局':(placement.shared?'并列 ':'')+'第 '+placement.rank+' 名 / '+rows.length+' 人');
 const line=comeback?'落后 '+stats.deficit+' 分，最后反超 '+margin+' 分':stats.chain>=3?stats.chain+' 连破，势不可挡':n.critKills?n.critKills+' 次精准击破':stats.blades?'一刀听雨，'+stats.blades+' 次近战击破':won||tied?dossiers[k][1]:margin===-1?'距离榜首只差一次击破':me.damage?'这局打出了 '+me.damage+' 点伤害':'换条路线，试试侧翼突进';
 const recap=mapNames[rules.mapId]+'   /   '+kitNames[rules.pool]+'   /   '+rules.seconds+' 秒';
 const teamSize=(rows.length-bots)+' 真人'+(bots?' + '+bots+' 人机':'');
 n.final={headline,line,recap,band,teamSize,award,rules,stats,won,comeback,tied,restored,mvp:!!spot?.mvp,artist:spot?.star?.suit??null,artistName:spot?.star?.nick||''};
 return n.final
}
$('allScores').onclick=()=>{if(honours.data?.solo)hideHonours();else if(net)results(net)};
$('watchAgain').onclick=()=>{$('result').close();showHonours(net?.final,false)};

$('again').onclick=()=>{
 if(honours.data?.solo){hideHonours();start();return}
 if(!net||net.action)return;
 const n=net;hideHonours();
 if(hostNow()){
  if($('launch').disabled){tell('邀请好友或增加人机后再战');return}
  roomAction('start',{practice:n.members.filter(m=>!m.bot).length===1})
 }else if(!n.me.ready)roomAction('ready',{ready:true})
};
$('shareRound').onclick=()=>{
 const d=honours.data,s=d.stats;
 if(d.solo){copyValue('我用'+suits[s.suit].name+'刷新了《星环截击》单人挑战纪录，拿到 '+d.band+'。你能超过我吗？\n'+location.origin+'/','挑战成绩已复制');return}
 const text='《星环截击》'+d.band+'　'+d.teamSize+'\n我用'+suits[s.suit].name+'拿下 '+s.kills+' 击破 / '+s.damage+' 伤害。'+d.line+'\n'+d.recap+'，按同一套规则来一局？\n'+recipeURL(d.rules);
 copyValue(text,'战报和同款玩法已复制。一起玩可返回房间复制邀请链接。')
};
$('saveCard').onclick=()=>{honours.capture=true};
function celebrate(c,w,h,t,won){
 const palette=['#7affdf','#ffde58','#fff2c1','#78d8ff','#ffa569'];
 c.save();c.globalAlpha=clamp((7.5-t)*1.5)*(won?.96:.44);
 for(let i=0;i<(won?104:53);i++){
  const start=t-(i%17)*.048;if(start<0)continue;
  const vx=(i*73%151)/151,vy=.68+(i*17%43)/71;
  const a=start*vy,y=h*(.76-2.39*a+1.64*a*a);
  if(y>h||y<-16)continue;
  c.save();c.translate((i%2?-1:1)*(vx*a*w*.588-12)+(i%2?w:0),y);
  c.rotate(9.2*start+i);c.fillStyle=palette[i%5];c.fillRect(0,0,4.5,6+6*Math.cos(i+t*8));c.restore()
 }
 c.restore()
}
