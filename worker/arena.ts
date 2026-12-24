const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const uuid=(s:unknown)=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(s);
async function ranks(db:D1Database,id:string){
 const {results}=await db.prepare('SELECT nick,best,kills,accuracy,id=? AS mine FROM pilots WHERE best>=0 ORDER BY best DESC,reached,id LIMIT 30').bind(id).all();
 const personal=await db.prepare('SELECT nick,best,1+(SELECT COUNT(*) FROM pilots b WHERE b.best>a.best OR (b.best=a.best AND (b.reached<a.reached OR (b.reached=a.reached AND b.id<a.id)))) AS rank FROM pilots a WHERE id=? AND best>=0').bind(id).first();
 return reply({results,personal})
}
export async function arena(req:Request,db:D1Database){
 const fail=(reason:string,status=400)=>reply({reason},status);
 if(!db)return fail('storage',503);
 if(req.method!=='POST'||!req.headers.get('content-type')?.startsWith('application/json')||Number(req.headers.get('content-length'))>1600)return fail('format');
 const body=await req.text();
 if(body.length>1000)return fail('format');
 let v;
 try{v=JSON.parse(body)}catch{return fail('format')}
 if(!v||!uuid(v.id))return fail('id');
 const {id,action,ticket,kills,deaths,shots,hits,score}=v;
 const now=Date.now();
 if(action==='list')return ranks(db,id);
 if(action==='erase'){
  await db.prepare('DELETE FROM pilots WHERE id=?').bind(id).run();
  return ranks(db,id)
 }
 if(action==='start'){
  const nick=String(v.nick||'').trim().normalize('NFKC');
  if(!/^[\p{L}\p{N}_-]{1,12}$/u.test(nick))return fail('name');
  const token=crypto.randomUUID();
  await db.prepare('INSERT INTO pilots (id,nick,started,ticket) VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET started=excluded.started,ticket=excluded.ticket').bind(id,nick,now,token).run();
  if(Math.random()<.025)await db.prepare('DELETE FROM pilots WHERE best<0 AND started<?').bind(now-86400000).run();
  return reply({ticket:token})
 }
 if(action!=='finish'||!uuid(ticket))return fail('ticket');
 const nick=String(v.nick||'').trim().normalize('NFKC');
 if(!/^[\p{L}\p{N}_-]{1,12}$/u.test(nick))return fail('name');
 if(![score,kills,shots,hits,deaths].every(x=>Number.isSafeInteger(x)&&x>=0)||shots>1000||hits>shots||kills>hits*10||kills>68||deaths>34||score%10||score>390*kills+(kills?1270:0)||score<kills*130-deaths*180)return fail('stats');
 const r=await db.prepare('UPDATE pilots SET ticket=NULL, nick=CASE WHEN ?>best THEN ? ELSE nick END,kills=CASE WHEN ?>best THEN ? ELSE kills END,accuracy=CASE WHEN ?>best THEN ? ELSE accuracy END,reached=CASE WHEN ?>best THEN ? ELSE reached END,best=max(best,?) WHERE id=? AND ticket=? AND started BETWEEN ? AND ?').bind(score,nick,score,kills,score,Math.round(hits*100/Math.max(shots,1)),score,now,score,id,ticket,now-3600000,now-55000).run();
 if(!r.meta.changes)return fail('expired',409);
 return ranks(db,id)
}
