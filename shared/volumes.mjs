// Exact oriented structural boxes for solid wings, pillars, canopies and roofs.
// Small spatial bins let a ray stop at its first occupied interval.
const unit=12,stride=128,none=[],guard=.62;
const cell=x=>Math.floor(x/unit);
const key=(x,z)=>x+z*stride;
function contains(b,x,z,r){
 const a=x-b.x,d=z-b.z;
 if(b.tree)return a*a+d*d<(b.radius+r)**2-1e-6;
 return Math.abs(a*b.c-d*b.s)<b.w+r-1e-6&&Math.abs(a*b.s+d*b.c)<b.d+r-1e-6
}
// Clip to the trunk's height, then intersect its tapered circular section.
// Casting vertically and starting inside the volume are both legal.
function trunkRange(b,o,v,limit){
 let lo=0,hi=limit;
 if(Math.abs(v[1])<1e-10){
  if(o[1]<b.b||o[1]>b.t)return limit
 }else{
  const u=(b.b-o[1])/v[1],w=(b.t-o[1])/v[1];
  lo=Math.max(lo,Math.min(u,w));hi=Math.min(hi,Math.max(u,w));
  if(hi<lo)return limit
 }
 const x=o[0]-b.x,z=o[2]-b.z,r=b.w-(o[1]-b.b)*b.taper,dr=-v[1]*b.taper;
 const A=v[0]**2+v[2]**2-dr*dr,B=x*v[0]+z*v[2]-r*dr,C=x*x+z*z-r*r;
 if((A*lo+2*B)*lo+C<=0)return lo;
 const disc=B*B-A*C;
 if(disc<0)return limit;
 const root=Math.sqrt(disc);
 const t=B<0?C/(-B+root):Math.abs(A)>1e-12?(-B-root)/A:Infinity;
 return t>=lo&&t<=hi?t:limit
}
function range(box,o,v,limit){
 if(box.tree)return trunkRange(box,o,v,limit);
 const x=o[0]-box.x,z=o[2]-box.z,c=box.c,s=box.s;
 const p=x*c-z*s,q=x*s+z*c,u=v[0]*c-v[2]*s,w=v[0]*s+v[2]*c;
 let lo=0,hi=limit;
 for(let i=0;i<3;i++){
  const a=i===0?p:i===1?q:o[1],d=i===0?u:i===1?w:v[1];
  const left=i===0?-box.w:i===1?-box.d:box.b;
  const right=i===0?box.w:i===1?box.d:box.t;
  if(Math.abs(d)<1e-10){if(a<left||a>right)return limit;continue}
  const f=(left-a)/d,g=(right-a)/d;
  lo=Math.max(lo,Math.min(f,g));hi=Math.min(hi,Math.max(f,g));
  if(lo>hi)return limit
 }
 return lo
}
export function buildVolumes(rows,center,trees=[]){
 const index=new Map();
 let mark=0;
 function insert(box){
  const {x,z,c,s,w,d}=box;
  const rx=(w+guard)*Math.abs(c)+(d+guard)*Math.abs(s);
  const rz=(d+guard)*Math.abs(c)+(w+guard)*Math.abs(s);
  for(let i=cell(x-rx);i<=cell(x+rx);i++)for(let j=cell(z-rz);j<=cell(z+rz);j++){
   const k=key(i,j);
   let list=index.get(k);if(!list){list=[];index.set(k,list)}
   list.push(box)
  }
 }
 for(const [x,q,width,depth,base,height,angle] of rows){
  const rad=angle*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad),z=q+center;
  const w=width/2,d=depth/2,b=1+base,t=b+height;
  insert({x,z,c,s,w,d,b,t,stamp:0})
 }
 for(const {x,z,r,h} of trees){
  const w=.22*.53*r,height=.535*h;
  insert({x,z,c:1,s:0,w,d:w,b:1,t:1+height,stamp:0,tree:true,radius:w*.83,taper:w*.5/height})
 }
 const at=(x,z)=>index.get(key(cell(x),cell(z)))||none;
 function floor(x,z,r,cap,ground){
  let result=ground;
  for(const b of at(x,z)){
   if(b.t>result&&b.b<=cap+.0002&&contains(b,x,z,r))result=b.t
  }
  return result
 }
 function underside(x,z,r,head,limit){
  for(const b of at(x,z)){
   if(b.b>=head-.002&&b.b<limit&&contains(b,x,z,r))limit=b.b
  }
  return limit
 }
 function trace(o,v,far){
  const x=o[0]/unit,z=o[2]/unit,sx=v[0]>0?1:-1,sz=v[2]>0?1:-1;
  let i=Math.floor(x),j=Math.floor(z);
  const du=v[0]?unit/Math.abs(v[0]):Infinity,dv=v[2]?unit/Math.abs(v[2]):Infinity;
  let a=v[0]?Math.abs(i+(sx>0?1:0)-x)*du:Infinity;
  let b=v[2]?Math.abs(j+(sz>0?1:0)-z)*dv:Infinity;
  const token=++mark;
  for(;;){
   const bin=index.get(key(i,j));
   if(bin)for(const box of bin){
    if(box.stamp===token)continue;
    box.stamp=token;
    far=range(box,o,v,far);
    if(far<=0)return 0
   }
   if(Math.min(a,b)>=far)return far;
   if(a<b){i+=sx;a+=du}else{j+=sz;b+=dv}
  }
 }
 return {floor,underside,trace}
}
