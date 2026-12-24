// Indoor navigation shares the public gallery across repeated floors. Only
// ramps connect levels. A clear ray alone never implies a walkable route.
import {buildingAt,planOf,entrances,inHouse,inWorld,levelY,LEVEL,indoorVenues} from './interiors.mjs';
import {schoolDirect,schoolStep,schoolPatrol,groundLink} from './university-nav.mjs';
const length=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const storey=(h,a)=>Math.max(0,Math.min(h.count,Math.round(((a[2]||1)-1)/LEVEL)));
const at=(h,a)=>inHouse(h,a[0],a[1]);
const local=(h,p,n)=>inWorld(h,p[0],p[1],levelY(n));
const byPoint=(a,pad=0)=>buildingAt(a[0],a[1],pad);
const cache=new WeakMap();

function partition(h,n){
 const k=n===h.count?2:n===0?0:1;
 if(!cache.has(h))cache.set(h,[]);
 const groups=cache.get(h);if(groups[k])return groups[k];
 const f=planOf(h).floors[n];
 const boxes=f.parts.filter(b=>b.t>f.y+.36&&b.b<f.y+2&&b.key!=='stair').map(b=>[b.x,b.z,b.w*.5,b.d*.5]);
 for(const r of h.ramps)boxes.push([r.x,r.z,r.length*.5,1.22]);
 if(n&&h.kind==='library')boxes.push([0,h.inner+5.055,2.42,1.525]);
 // Swept square against axis-aligned boxes. The last separating axis is
 // perpendicular to the movement vector and keeps diagonal corners solid.
 function direct(a,b,r=.355){
  const dx=b[0]-a[0],dz=b[1]-a[1],u=(a[0]+b[0])*.5,v=(a[1]+b[1])*.5;
  const l=Math.abs(dx),d=Math.abs(dz);
  for(const box of boxes){
   const x=box[0]-u,z=box[1]-v,w=box[2]+r,t=box[3]+r;
   if(Math.abs(x)>w+l*.5||Math.abs(z)>t+d*.5)continue;
   if(Math.abs(x*dz-z*dx)<=w*d+t*l)return false
  }
  return true
 }
 const nodes=[];
 const insert=(x,z)=>{
  const p=[x,z];
  if(direct(p,p)&&!nodes.some(q=>length(q,p)<.23))nodes.push(p)
 };
 const {X,Z,lane,inner}=h;
 for(const r of h.ramps){
  for(const x of [r.high,r.low]){insert(x,r.z);insert(x,lane)}
 }
 insert(0,lane);insert(0,Z-1.18);
 for(const [x,z,u,v] of entrances(h))insert(x-u*.93,z-v*.93);
 insert(h.rear,lane);
 for(const s of [-1,1]){
  insert(s*(X-.9),lane);
  if(h.kind==='library'){
   for(const x of [3.23,4.98,6.91,X-.81]){
    insert(x*s,lane);insert(x*s,Z-4.49)
   }
   insert(0,Z-4.49);insert(s*1.12,Z-.91);insert(s*(X-.75),Z-.89)
  }else{
   const bays=Math.max(1,Math.floor((X-.3)/4.35)),w=(X-.3)/bays;
   for(let j=1;j<=bays;j++){
    for(const x of [s*(.3+j*w-.9),s*(.3+(j-1)*w+.86)]){
     insert(x,lane);insert(x,inner+3.02);insert(x,Z-1.13)
    }
   }
  }
 }
 const adj=nodes.map(()=>[]);
 for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++){
  const a=nodes[i],b=nodes[j];
  if(!direct(a,b))continue;
  const w=length(a,b);
  adj[i].push([j,w]);adj[j].push([i,w])
 }
 const plans=new Map();
 // Reuse a shortest-path tree for each landing or portal, even across
 // simultaneous matches. Player coordinates are never cache keys.
 function walk(a,b){
  if(direct(a,b,.319))return b;
  let end=-1,dist=Infinity;
  for(let i=0;i<nodes.length;i++){
   const d=length(nodes[i],b);
   if(d<dist&&direct(nodes[i],b,.311)){dist=d;end=i}
  }
  if(end===-1){
   for(let i=0;i<nodes.length;i++){
    const d=length(nodes[i],b);
    if(d<dist){dist=d;end=i}
   }
  }
  if(end<0)return b;
  if(!plans.has(end)){
   const cost=nodes.map(()=>Infinity),prev=nodes.map(()=>-1),done=new Set();
   cost[end]=0;
   for(;;){
    let u=-1,best=Infinity;
    for(let j=0;j<nodes.length;j++)if(!done.has(j)&&cost[j]<best){u=j;best=cost[j]}
    if(u===-1)break;
    done.add(u);
    for(const [j,w] of adj[u])if(cost[j]>best+w){
     cost[j]=best+w;prev[j]=u
    }
   }
   plans.set(end,{cost,prev})
  }
  const {cost,prev}=plans.get(end);
  let best=Infinity,step=-1,maxDist=-1;
  for(const r of [.315,.28]){
   for(let j=0;j<nodes.length;j++){
    if(!Number.isFinite(cost[j]))continue;
    const d=length(nodes[j],a),value=d+cost[j];
    if(value>best+.024||value>best-.024&&d<=maxDist||!direct(a,nodes[j],r))continue;
    step=j;best=value;maxDist=d
   }
   if(step!==-1)break
  }
  if(step<0)return nodes.reduce((p,q)=>length(p,a)<length(q,a)?p:q);
  if(maxDist<.145)return prev[step]<0?b:nodes[prev[step]];
  return nodes[step]
 }
 return groups[k]={walk,direct,nodes}
}
function portals(h){
 return h.portals??=entrances(h).map(([x,z,u,v])=>{
  const inside=[x-u*.88,z-v*.88],out=local(h,[x+u*1.13,z+v*1.13],0);
  const open=schoolDirect(out,out);
  return {inside,out,open}
 })
}
function choose(h,a,b){
 let best=Infinity,pick;
 for(const p of portals(h)){
  const value=length(a,p.out)+length(b,p.out)+(p.open?0:12);
  if(value<best){pick=p;best=value}
 }
 return pick
}
export function hallDirect(a,b){
 const h=byPoint(a,.38),other=byPoint(b,.38);
 if(!h&&!other)return schoolDirect(a,b);
 if(h!==other||Math.abs((a[2]||1)-(b[2]||1))>.41)return false;
 return partition(h,storey(h,a)).direct(at(h,a),at(h,b))
}
export function flightTarget(a,b){
 const h=byPoint(a);
 if(!h)return;
 const [x,z]=at(h,a);
 for(const r of h.ramps){
  const s=r.sign*(x-r.start);
  if(Math.abs(z-r.z)>1.178||s<-.56||s>r.length+.56)continue;
  const height=LEVEL*Math.max(0,Math.min(1,(s+.31)/r.length));
  const n=Math.round(((a[2]||1)-1-height)/LEVEL);
  if(n<0||n>=h.count)continue;
  const up=byPoint(b)===h&&storey(h,b)>n;
  return local(h,[up?r.high:r.low,r.z],up?n+1:n)
 }
}
export function hallStep(a,b){
 const h=byPoint(a,.42),target=byPoint(b);
 if(!h&&!target){
  // The outdoor route graph uses a conservative four-unit mask. Close
  // the last few steps to an apron using the detailed ground collision.
  if(length(a,b)<5.3&&Math.abs((b[2]||1)-(a[2]||1))<.32){
   if(groundLink(a,b))return b
  }
  return schoolStep(a,b)
 }
 if(!h){
  const p=choose(target,a,b);
  if(length(a,p.out)<.79)return local(target,p.inside,0);
  if(length(a,p.out)<3.3){
   const [u,v]=at(target,a);
   if(Math.abs(u)<target.X+.54||Math.abs(v)<target.Z+.54)return p.out
  }
  return schoolStep(a,p.out)
 }
 const flight=flightTarget(a,b);
 if(flight)return flight;
 const n=storey(h,a),to=h===target?storey(h,b):0;
 const p=at(h,a),path=partition(h,n);
 if(to===n){
  const dest=h===target?at(h,b):at(h,choose(h,a,b).out);
  return local(h,path.walk(p,dest),n)
 }
 const up=n<to;
 let best=Infinity,launch,land;
 for(const r of h.ramps){
  const l=[up?r.low:r.high,r.z],t=[up?r.high:r.low,r.z];
  const d=length(l,p)+length(local(h,t,n),b)*.33;
  if(d<best){best=d;launch=l;land=t}
 }
 if(length(p,launch)<.415)return local(h,land,n+(up?1:-1));
 return local(h,path.walk(p,launch),n)
}
export function indoorPatrol(m,members,room,a,brain,now,rng){
 const humans=members.filter(p=>!p.bot&&p.hp&&p.pose);
 const person=humans[m.bot%Math.max(1,humans.length)]?.pose;
 const visitor=person?[person[0],person[2],person[1]-1.72]:null;
 const active=indoorVenues[room.venue-1];
 const occupied=visitor&&byPoint(visitor);
 const h=occupied&&(active||m.bot%3!==0)?occupied:active;
 if(!h||!active&&!occupied)return schoolPatrol(m,members,room,a,brain,now,rng);
 // The group converges on a public gallery, never an unseen player's exact position.
 const n=occupied===h?storey(h,visitor):(m.bot%3===0?1:0);
 const next=brain.visit=(brain.visit||0)+1;
 const to=next%4===0?Math.min(h.count,n+1):n;
 const s=(m.bot+next)%2?1:-1;
 return local(h,[s*Math.min(h.X-1.1,(next%3===0?.68:.28)*h.X),h.lane],to)
}
