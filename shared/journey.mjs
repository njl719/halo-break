// Progress is cosmetic, local to a browser and independent of the leaderboard.
// A completed server round contributes at most once, even after a remount.
export const milestones=[0,90,260,600,1300,2600,4800,9000];
export const ranks=['启航','逐风','破云','凌空','流光','越星','破晓','星环王牌'];
export const stamps=[
 ['首航','完成一局',p=>p.rounds>=1],
 ['拿下一城','取得一次胜利',p=>p.wins>=1],
 ['巡游者','在三张地图对战',p=>(p.places&31).toString(2).replace(/0/g,'').length>=3],
 ['听雨','用刀击破对手',p=>p.blades>=1],
 ['破阵','单次连破 3 人',p=>p.chain>=3],
 ['逆风','落后至少 2 分后赢下对局',p=>p.returns>=1],
 ['万花筒','使用 5 位角色参战',p=>(p.cast&496)===496],
 ['闪光时刻','连续 3 天完成每日目标',p=>p.bestDays>=3],
 ['星港常客','完成 30 局',p=>p.rounds>=30],
 ['满天星','达成 100 次击破',p=>p.frags>=100]
];
const counters=['xp','wins','rounds','frags','deaths','damage','places','cast','chain','blades','returns','days','single','best'];
export function rankAt(xp){
 const i=milestones.filter(v=>v<=xp).length-1;
 return {name:ranks[i],level:i+1,base:milestones[i],next:milestones[i+1]||0}
}
export const assignments=[
 ['完成两局',2,s=>1],['累计 3 次击破',3,s=>s.kills],['累计造成 300 点伤害',300,s=>s.damage],
 ['连破 2 人',2,s=>s.chain>1?2:0],['用刀完成一次击破',1,s=>s.blades],['打完一局人机练习',1,s=>+!!s.bots],
 ['在任意地图赢下一局',1,s=>+!!s.won]
];
export function dayIndex(d=new Date()){return Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000)}
const integer=n=>Number.isSafeInteger(n)&&n>=0?Math.min(n,1e9):0;
export function readProfile(o,day=dayIndex()){
 const p=Object.fromEntries(counters.map(k=>[k,integer(o?.[k])]));
 p.bestDays=Math.max(p.days,integer(o?.bestDays));
 p.recent=Array.isArray(o?.recent)?o.recent.filter(key=>typeof key==='string'&&key.length<=36).slice(0,80):[];
 p.daily=o?.day===day?integer(o.daily):0;p.day=day;p.last=integer(o?.last);
 p.title=stamps.some(a=>a[0]===o?.title&&a[2](p))?o.title:'';
 return p
}
export function reward(old,key,s,day=dayIndex()){
 const p=readProfile(old,day);
 if(p.recent.includes(key))return {profile:p,gain:0,fresh:[],cleared:false};
 const prior=stamps.map(a=>a[2](p)),[,limit,rate]=assignments[day%assignments.length];
 p.recent=[key,...p.recent.slice(0,79)];
 p.rounds++;p.wins+=+!!s.won;p.frags+=s.kills;p.deaths+=s.deaths;p.damage+=s.damage;
 p.returns+=+(s.won&&s.deficit>=2);p.chain=Math.max(s.chain,p.chain);p.blades+=s.blades;
 p.places|=1<<s.map;p.cast|=1<<Math.min(8,s.suit);p.best=Math.max(p.best,s.kills);
 if(s.solo)p.single++;
 const was=p.daily>=limit;
 p.daily=Math.min(limit,p.daily+rate(s));
 const cleared=!was&&p.daily>=limit;
 if(cleared){p.days=p.last===day-1?p.days+1:1;p.last=day;p.bestDays=Math.max(p.days,p.bestDays)}
 const gain=Math.round(s.seconds*.5)+s.kills*6+(s.won?18:0)+Math.min(20,Math.floor(s.damage/100))+(cleared?50:0);
 p.xp+=gain;
 const fresh=stamps.filter((a,i)=>!prior[i]&&a[2](p)).map(a=>a[0]);
 if(!p.title&&fresh.length)p.title=fresh[0];
 return {profile:p,gain,fresh,cleared}
}
// Tied leaders share the result. Damage sorts the table but never breaks a tie.
export function adjudicate(mode,rows,pid){
 const teams=mode==='team',me=rows.find(m=>m.pid===pid);
 const tally=[0,0];
 let top=0;for(const m of rows){tally[m.team]+=m.kills;top=Math.max(top,m.kills)}
 const leaders=rows.filter(m=>m.kills===top);
 const joint=teams?tally[0]===tally[1]:!top||leaders.length>1;
 const ahead=!!me&&(teams?tally[me.team]>=tally[1-me.team]:me.kills===top);
 const tied=ahead&&joint,won=ahead&&!joint;
 const margin=!me?0:teams?tally[me.team]-tally[1-me.team]:me.kills-Math.max(0,...rows.filter(v=>v!==me).map(m=>m.kills));
 return {me,teams,won,tied,ahead,top,tally,margin,leaders}
}

// Damage orders rows in the table. Equal elimination counts share a rank.
export function placeFor(rows,me){
 let rank=1,same=0;
 for(const r of rows){if(r.kills>me.kills)rank++;else if(r.kills===me.kills)same++}
 return {rank,shared:same>1}
}
export function frozenRows(room){
 if(!room?.report||room.turn<1)return null;
 try{
  const rows=JSON.parse(room.report);
  if(!Array.isArray(rows)||!rows.length||rows.some(r=>!r||typeof r.pid!=='string'||!Number.isInteger(r.kills)))return null;
  return rows
 }catch{return null}
}
export function roundKey(room){
 return 'versus-'+room.began+'-'+room.turn
}
