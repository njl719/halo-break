import {routeMask} from './school-data.mjs';
import {inflateGrid,schoolFloor,schoolClear,schoolTrees,campusExtras,CENTER,schoolFocus,campusDistricts,activeDistrict} from './campus.mjs';

import {buildingAt} from './interiors.mjs';

// The whole campus uses local, goal-directed searches. A dense all-pairs
// table would scale quadratically with the number of walkable cells.
const W=180,D=400,N=W*D,adj=[-W,1,W,-1];
const wx=i=>(i%W-89.5)*4,wz=i=>(Math.floor(i/W)-199.5)*4+CENTER;
const point=i=>[wx(i),wz(i),1];
const index=(x,z)=>Math.max(1,Math.min(W-2,Math.floor(x/4+90)))+W*Math.max(1,Math.min(D-2,Math.floor((z-CENTER)/4+200)));
let mask,nav,links,groves;
function registerTrees(){
 // A four-metre square is often navigable on both sides of a narrow trunk.
 // Close individual edges crossing it instead of discarding the whole cell.
 links=new Uint8Array(N);groves=new Array(N);
 for(const {x,z,r} of schoolTrees()){
  const mid=index(x,z),radius=.53+.097*r;
  for(let row=-1;row<=1;row++)for(let col=-1;col<=1;col++){
   const i=mid+row*W+col;
   const dx=x-wx(i),dz=z-wz(i);
   if(Math.abs(dx)<=2+radius&&Math.abs(dz)<=2+radius){
    (groves[i]??=[]).push({x,z,r2:radius*radius})
   }
   if(dx*dx+dz*dz<radius*radius)mask[i]=1;
   if(dx>=0&&dx<=4&&Math.abs(dz)<radius){links[i]|=2;links[i+1]|=8}
   if(dz>=0&&dz<=4&&Math.abs(dx)<radius){links[i]|=4;links[i+W]|=1}
  }
 }
}
function build(){
 mask=inflateGrid(routeMask,N);registerTrees();
 for(let j=0;j<D;j++){mask[j*W]=mask[j*W+W-1]=1}
 mask.fill(1,0,W);mask.fill(1,N-W);
 for(const [x,z,w,d,,,k] of campusExtras){
  if(k==='boundary')continue;
  const a=index(x-w/2-2.47,z-d/2-2.47),b=index(x+w/2+2.47,z+d/2+2.47);
  for(let i=a;i<=b;i+=W)for(let j=i;j<=i+(b%W-a%W);j++){
   if(Math.abs(wx(j)-x)<w/2+2.43&&Math.abs(wz(j)-z)<d/2+2.43)mask[j]=1
  }
 }
 const usable=[];
 // Retain the connected outdoor component and exclude enclosed courtyards.
 const open=new Int32Array(N),seed=index(31,CENTER-152);
 if(mask[seed])throw Error('Missing campus origin');
 let end=1;open[0]=seed;mask[seed]=2;
 for(let start=0;start<end;start++){
  const i=open[start];
  for(let j=0;j<4;j++){
   const d=adj[j];
   if(mask[i+d]!==0||links[i]&(1<<j))continue;
   mask[i+d]=2;open[end++]=i+d
  }
 }
 for(let i=0;i<N;i++)mask[i]=+(mask[i]!==2);
 for(const [x,q] of campusDistricts){
  const local=[];
  for(let j=-16;j<=16;j+=4)for(let i=-20;i<=20;i+=4){
   const cell=index(x+i,CENTER+q+j);if(!mask[cell])local.push(point(cell))
  }
  if(!local.length)throw Error('Disconnected campus district');
  usable.push(local)
 }
 nav={n:end,pts:usable.flat(),districts:usable,queue:open,previous:new Int32Array(N),stamp:new Uint32Array(N),seq:0};
 return nav
}
export function schoolGraph(){return nav||build()}
// A spawn or a strafe may leave the four-metre graph. Reconnect from
// the same side of a bench, tree or wall instead of steering through it.
export function groundLink(a,b){
 const [x,z]=a,u=b[0]-x,v=b[1]-z;
 const sx=x+u*.5,sz=z+v*.5;
 for(const [cx,cz,w,d,,,kind] of campusExtras){
  if(kind==='boundary')continue;
  const rx=w*.5+.309,rz=d*.5+.309,dx=sx-cx,dz=sz-cz;
  if(Math.abs(dx)>rx+Math.abs(u)*.5||Math.abs(dz)>rz+Math.abs(v)*.5)continue;
  if(Math.abs(dx*v-dz*u)<=rx*Math.abs(v)+rz*Math.abs(u))return false
 }
 const n=Math.ceil(Math.hypot(u,v)*5);
 for(let i=1;i<=n;i++){
  const px=x+u*i/n,pz=z+v*i/n;
  if(!schoolClear(px,pz,1,1.97,.31,.43)||buildingAt(px,pz,.31))return false
 }
 return true
}
function nearPoint(a,escape=false){
 const [x,z]=a;
 const center=index(x,z);
 if(!mask[center]&&(!escape||schoolDirect(a,point(center))))return center;
 let fallback=-1;
 for(let r=1;r<17;r++){
  let winner=-1,score=Infinity;
  for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
   if(Math.abs(j)!==r&&Math.abs(i)!==r)continue;
   const at=index(x+4*i,z+4*j);
   if(mask[at])continue;
   const d=(wx(at)-x)**2+(wz(at)-z)**2;
   if(fallback<0)fallback=at;
   if(d<score&&(!escape||groundLink(a,point(at)))){score=d;winner=at}
  }
  if(winner>=0)return winner;
  if(escape&&r>=3&&fallback>=0)return nearPoint(a)
 }
 return fallback
}
export function schoolDirect(a,b){
 if(!mask)build();
 const x=b[0]-a[0],z=b[1]-a[1];
 const steps=1+Math.ceil(Math.max(Math.abs(x),Math.abs(z))*3);
 for(let i=0;i<=steps;i++){
  const u=a[0]+i*x/steps,v=a[1]+i*z/steps,cell=index(u,v);
  if(mask[cell])return false;
  const trees=groves[cell];
  if(trees)for(const t of trees)if((u-t.x)**2+(v-t.z)**2<t.r2)return false
 }
 return true
}
function search(g,start,end){
 const {queue,previous,stamp}=g;
 if(g.seq>=0xfffffffe){stamp.fill(0);g.seq=0}
 const mark=++g.seq;
 stamp[start]=mark;queue[0]=start;
 let head=0,tail=1;
 while(head<tail&&stamp[end]!==mark){
  const node=queue[head++];
  for(let j=0;j<4;j++){
   const k=node+adj[j];if(mask[k]||stamp[k]===mark||links[node]&(1<<j))continue;
   stamp[k]=mark;previous[k]=node;queue[tail++]=k
  }
 }
 return stamp[end]===mark
}
export function schoolStep(a,b){
 const g=schoolGraph();
 if(schoolDirect(a,b))return b;
 const start=nearPoint(a,true),end=nearPoint(b);
 if(start<0||end<0)return a;
 if(start===end)return groundLink(a,b)?b:point(end);
 if(!search(g,start,end))return a;
 const {previous}=g;
 let at=end,second=end;
 while(previous[at]!==start){second=at;at=previous[at]}
 if(schoolDirect(a,point(second)))return point(second);
 if(!schoolDirect(a,point(at))&&!groundLink(a,point(at)))return point(start);
 return point(at)
}
// The four-metre graph is coarser than the collision field. Confirm shortcuts
// against the swept player footprint before cutting a corner.
export function walkSegment(a,b){
 if(!schoolDirect(a,b))return false;
 const x=b[0]-a[0],z=b[1]-a[1],n=1+Math.ceil(Math.max(Math.abs(x),Math.abs(z))*6);
 // The training platforms are placed after terrain sampling. Reject an
 // intersecting swept segment on the two box axes and its own normal.
 const midX=a[0]+x*.5,midZ=a[1]+z*.5,halfX=Math.abs(x)*.5,halfZ=Math.abs(z)*.5;
 for(const [cx,cz,w,d,,,kind] of campusExtras){
  if(kind==='boundary')continue;
  const rx=w*.5+.432,rz=d*.5+.432,dx=midX-cx,dz=midZ-cz;
  if(Math.abs(dx)>rx+halfX||Math.abs(dz)>rz+halfZ)continue;
  if(Math.abs(dx*z-dz*x)<=rx*Math.abs(z)+rz*Math.abs(x))return false
 }
 for(let i=0;i<=n;i++)if(schoolFloor(a[0]+x*i/n,a[1]+z*i/n,1.4,.403)>1.31)return false;
 return true
}
// Fetch a pedestrian polyline on demand. Simplify the return path only
// across clear cells, retaining corners around buildings and courtyards.
export function schoolPath(a,b){
 const g=schoolGraph();
 if(walkSegment(a,b))return [a,b];
 const start=nearPoint(a),end=nearPoint(b);
 if(start<0||end<0||!search(g,start,end))return [a,b];
 let nodes=[b];
 for(let at=end;at!==start;at=g.previous[at])nodes.push(point(at));
 nodes.push(point(start));
 let p=a,i=nodes.length-1,route=[a];
 while(i>=0){
  let k=i;
  while(k>0&&walkSegment(p,nodes[k-1]))k--;
  p=nodes[k];route.push(p);i=k-1
 }
 return route
}
export function schoolPatrol(m,members,room,here,brain,now,rng){
 const g=schoolGraph();
 const peers=members.filter(p=>!p.bot&&p.hp&&p.pose&&p.pid!==m.pid);
 const district=activeDistrict(room,now);
 const [x,q]=schoolFocus(district);
 const human=peers.length?peers[m.bot%peers.length]:null;
 // Regroup near a traversing human at a coarse district, without granting
 // any visibility, aim or damage through cover.
 if(human&&(room.seconds!==300||m.bot%3===1)&&Math.hypot(human.pose[0]-x,human.pose[2]-q-CENTER)>23){
  const p=human.pose;
  const near=nearPoint([Math.round(p[0]/12)*12+Math.floor(rng()*4),Math.round(p[2]/12)*12+Math.floor(rng()*4)]);
  if(near>=0)return point(near)
 }
 const targets=g.districts[(Math.max(1,district||1)-1)%g.districts.length];
 let score=-Infinity,best=targets[0];
 for(let k=0;k<10;k++){
  const t=targets[Math.floor(rng()*targets.length)];
  const travel=Math.min(15,Math.hypot(here[0]-t[0],here[1]-t[1]));
  const rank=travel-.54*Math.hypot(t[0]-x,t[1]-CENTER-q)+rng()*4;
  if(rank>score){best=t;score=rank}
 }
 return best
}
