import {SCHOOL} from './campus.mjs';
import {hallDirect,hallStep} from './house-nav.mjs';
import {schoolGraph} from './university-nav.mjs';
import {courses,inside,topAt,feetOf,advanceBody,lakeBody,springs,LAKE,MID} from './skyway.mjs';
import {sizes} from './wings.mjs';

// A waypoint is [x,z,foot height]. Ray visibility and path connectivity
// are independent, particularly under the two cross-map skybridges.
const navs=[];
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const level=p=>p[2]||1;
const near=(a,b)=>Math.abs(level(a)-level(b))<.08;
const isDeck=b=>b[6]==='terrace'||b[6]==='bridge';
function clearPath(a,b,boxes,r){
  const dx=b[0]-a[0],dz=b[1]-a[1];
  for(const rect of boxes){
    const x=rect[0]-a[0],z=rect[1]-a[1],w=rect[2]*.5+r,l=rect[3]*.5+r;
    let lo=0,hi=1;
    if(Math.abs(dx)<1e-7){if(Math.abs(x)>w)continue}
    else{
      const t=x/dx,d=w/Math.abs(dx);
      lo=Math.max(0,t-d);hi=Math.min(1,t+d);if(lo>hi)continue;
    }
    if(Math.abs(dz)<1e-7){if(Math.abs(z)>l)continue}
    else{
      const t=z/dz,d=l/Math.abs(dz);
      lo=Math.max(lo,t-d);hi=Math.min(hi,t+d);
    }
    if(lo<=hi)return false;
  }
  return true;
}
function link(a,b,g,r=.312){
  if(!near(a,b))return false;
  if(level(a)<1.1)return clearPath(a,b,g.low,r);
  if(!clearPath(a,b,g.high,r))return false;
  const n=Math.ceil(dist(a,b)*2.5);
  for(let i=0;i<=n;i++){
    const t=i/(n||1),x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;
    if(!g.decks.some(block=>inside(block,x,z,.018)))return false;
  }
  return true;
}
export function corridor(a,b,id,r=.312){return id===SCHOOL?hallDirect(a,b):link(a,b,navigation(id),r)}
export function navigation(id){
  if(id===SCHOOL)return schoolGraph();
  if(navs[id])return navs[id];
  const solids=courses[id];
  const g={low:solids.filter(b=>b[5]<2),high:solids.filter(b=>b[5]>2&&b[6]!=='bridge'),
    decks:solids.filter(isDeck),ramps:solids.filter(b=>b[7]),pts:[]};
  const {pts}=g,edges=[];
  const add=(x,z,h=1)=>{
    const p=[x,z,h];
    const i=pts.findIndex(a=>near(a,p)&&dist(a,p)<.06);
    if(i>=0)return i;
    if(!link(p,p,g,.36))return -1;
    return pts.push(p)-1;
  };
  const [width,depth]=sizes[id];
  for(const b of [...g.low,...g.high]){
    if(b[6]==='boundary')continue;
    for(const s of [-1,1])for(const t of [-1,1]){
      const x=b[0]+s*(b[2]*.5+.47),z=b[1]+t*(b[3]*.5+.47);
      if(Math.abs(x)>width-.48||Math.abs(z-MID)>depth-.48)continue;
      add(x,z,b[5]>2?b[5]:1);
    }
  }
  for(const [x,z,w,d,top] of g.decks){
    for(const s of [-1,1]){
      for(const t of [-1,1])add(x+s*(w*.5-.51),z+t*(d*.5-.49),top);
      if(Math.abs(x)<1)add(s*(w*.5+.38),z,top);
    }
    add(x,z,top);
  }
  for(const ramp of g.ramps){
    const [x,z,,d,,,,slope]=ramp,sign=Math.sign(slope);
    const lower=add(x,z-sign*(d*.5+.59)),upper=add(x,z+sign*(d*.5+.59),topAt(ramp,z+sign*d));
    if(lower<0||upper<0)throw Error('Blocked ramp '+id);
    edges.push([lower,upper,d+1.2],[upper,lower,d+1.2]);
  }
  if(id===LAKE)for(const p of springs){
    const from=add(p.x,p.z),to=add(p.x,MID+p.sign,4.6);
    edges.push([from,to,4.2]);
  }
  for(const s of [-1,1]){
    for(const i of [-.74,0,.74])add(i*width,MID+s*(depth-1.2));
  }
  const n=g.n=pts.length;
  const steps=g.steps=new Int16Array(n*n).fill(-1);
  const length=g.length=new Float32Array(n*n).fill(Infinity);
  for(let i=0;i<n;i++)for(let j=0;j<=i;j++)if(i===j||link(pts[i],pts[j],g)){
    length[i*n+j]=length[j*n+i]=dist(pts[i],pts[j]);
    steps[i*n+j]=j;steps[j*n+i]=i;
  }
  for(const [i,j,d] of edges){
    if(i<0||j<0)throw Error('Invalid link '+id);
    length[i*n+j]=d;steps[i*n+j]=j;
  }
  for(let k=0;k<n;k++)for(let i=0;i<n;i++){
    const v=length[i*n+k];if(!Number.isFinite(v))continue;
    for(let j=0;j<n;j++){
      const via=v+length[k*n+j];
      if(via+.001<length[i*n+j]){length[i*n+j]=via;steps[i*n+j]=steps[i*n+k]}
    }
  }
  g.highPoints=pts.filter(p=>p[2]>2);
  navs[id]=g;return g;
}

export function botLocation(p){
  return [p[0],p[2],Math.max(1,feetOf(p))];
}
// Ramps commit the bot to a traversal until its feet reach the next level.
// Never switch to a waypoint directly overhead in the lower passage.
export function steer(here,goal,id){
  if(id===SCHOOL)return hallStep(here,goal);
  const g=navigation(id),{n,pts,length}=g;
  for(const b of g.ramps)if(inside(b,here[0],here[1],.346)&&Math.abs(level(here)-topAt(b,here[1]))<.24){
    const sign=Math.sign(b[7])*(level(goal)>2.3?1:-1);
    return [b[0],b[1]+sign*(b[3]*.5+.60)];
  }
  if(link(here,goal,g))return goal;
  let best=Infinity,to=0;
  for(let i=0;i<n;i++){
    const d=dist(goal,pts[i])+Math.abs(level(goal)-level(pts[i]))*3;
    if(d<best){best=d;to=i}
  }
  let from=-1,score=Infinity,span=-1;
  for(let i=0;i<n;i++){
    const p=pts[i];
    if(!near(here,p)||!Number.isFinite(length[i*n+to]))continue;
    const d=dist(here,p),s=d+length[i*n+to];
    if(s>score+.02||s>score-.02&&d<span||!link(here,p,g))continue;
    score=s;span=d;from=i;
  }
  if(from<0)return pts[to];
  if(span<.13){
    const next=g.steps[from*n+to];
    if(next<0||next===from)return goal;
    return pts[next];
  }
  return pts[from];
}
export function strideBot(m,vx,vz,dt,id,others){
  const p=m.pose,b=m.brain;
  const q=b.body??lakeBody(p[0],p[2],feetOf(p),id);
  const x=q.x,z=q.z;
  for(const a of others){
    if(!a.hp||!a.pose||a.pid===m.pid||Math.abs(feetOf(a.pose)-q.y)>1.3)continue;
    const dx=x-a.pose[0],dz=z-a.pose[2],d=Math.hypot(dx,dz);
    if(d<1.24&&d>.001){vx+=(1.24-d)*dx/d*1.26;vz+=(1.24-d)*dz/d*1.26}
  }
  const steps=Math.ceil(dt*60),h=dt/steps;
  for(let i=0;i<steps;i++)advanceBody(q,q.flight?0:vx*h,vz*h,h,0,false);
  b.body=q;
  p[0]=q.x;p[2]=q.z;p[1]=q.y+1.72;p[13]=q.air;
  p[11]=clamp((q.x-x)/dt,-8.5,8.5);p[12]=clamp((q.z-z)/dt,-8.5,8.5);
  p[9]=Math.min(1,Math.hypot(p[11],p[12])/3.7);
}
