let board=[],resume=false,last=performance.now(),menuClock=0;
try{board=JSON.parse(localStorage.orbitFPSBoard||'[]');$('sense').value=localStorage.orbitFPSSense||75}catch{}
let id=crypto.randomUUID(),ticketPromise=null,roundNick='',mine=null,lastList=[],eraseTimer,runNumber=0;
const defaultNick='飞行员'+crypto.randomUUID().slice(0,4);
try{id=localStorage.skyId||id;localStorage.skyId=id;$('nick').value=localStorage.skyNick||defaultNick}catch{$('nick').value=defaultNick}
async function api(action,data={}){
 const res=await fetch('/api/arena',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,id,...data}),signal:AbortSignal.timeout(12500)});
 if(!res.ok)throw Error('network '+res.status);
 return res.json()
}
function fillList(data){
 mine=data.personal;lastList=data.results;
 $('mine').textContent=mine?'我的排名 #'+mine.rank+'　最高分 '+mine.best:'完成一局，挑战榜首';
 $('erase').hidden=!mine;
 $('rows').replaceChildren();
 for(let [i,r] of lastList.entries()){
 const tr=document.createElement('tr');if(r.mine)tr.className='self';
 for(let v of [i+1,r.nick,r.kills,r.accuracy+'%',r.best]){
 let td=document.createElement('td');td.textContent=v;tr.append(td)
 }
 $('rows').append(tr)
 }
 if(!lastList.length)$('rows').innerHTML='<tr><td colspan="5">还没有战绩，来拿第一个榜首！</td></tr>';
 $('best').textContent=String(lastList[0]?.best||0).padStart(6,'0')
}
async function refresh(){
 try{fillList(await api('list'))}catch{$('mine').textContent='暂时无法连接，请点刷新'}
}
function openBoard(){$('ranks').showModal();refresh()}
$('openRanks').onclick=$('resultRank').onclick=openBoard;
$('closeRanks').onclick=()=>$('ranks').close();
$('refresh').onclick=refresh;
$('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText(location.origin+'/');$('copy').textContent='链接已复制'}catch{$('mine').textContent=location.origin+'/'}
 setTimeout(()=>$('copy').textContent='复制挑战链接',1800)
};
$('erase').onclick=async()=>{
 if(!$('erase').dataset.sure){
 $('erase').dataset.sure='y';$('erase').textContent='确认删除？';
 eraseTimer=setTimeout(()=>{$('erase').textContent='删除我的记录';delete $('erase').dataset.sure},3500);return
 }
 try{fillList(await api('erase'));$('sync').textContent='战绩已删除'}catch{$('mine').textContent='删除失败，请重试'}
};
setInterval(()=>{if(!document.hidden&&$('ranks').open)refresh()},15000);
function beginRound(){
 runNumber++;roundNick=$('nick').value.trim().normalize('NFKC');
 if(!/^[\p{L}\p{N}_-]{1,12}$/u.test(roundNick))roundNick=defaultNick;
 $('nick').value=roundNick;
 try{localStorage.skyNick=roundNick}catch{}
 ticketPromise=api('start',{nick:roundNick}).catch(()=>null)
}
async function postRound(){
 let payload={nick:roundNick,score,kills,hits,shots,deaths},run=runNumber;
 $('sync').textContent='正在同步成绩…';
 const token=await ticketPromise;
 if(!token){$('sync').textContent='本局开场时未连接到排行榜';return}
 try{
 let data=await api('finish',{...payload,ticket:token.ticket});if(run!==runNumber)return;
 fillList(data);$('sync').textContent='共享榜第 '+mine.rank+' 名　个人最佳 '+mine.best+' 分'
 }catch{if(run===runNumber)$('sync').textContent='本局成绩未同步，请检查网络后再战'}
}
