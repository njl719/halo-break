// Find a clear camera pose for the entire frontage. Buildings remain in place.
import {frontSpans} from '../shared/houses.mjs';
import {buildings,inHouse,inWorld,frontZ} from '../shared/interiors.mjs';
import {CENTER,schoolRay} from '../shared/campus.mjs';

const views=new Map();
const clampLens=angle=>Math.min(76,Math.max(54,angle*.84));
function crosses(h,a,b){
 const [x,z]=inHouse(h,a[0],a[2]),[u,v]=inHouse(h,b[0],b[2]);
 let near=0,far=1;
 for(const [p,q,l,r] of [[x,u,-h.X-.41,h.X+.41],[z,v,-h.Z-.31,h.fore+.46],[a[1],b[1],0,h.roof+1.3]]){
  if(p<l&&q<l||p>r&&q>r)return false;
  if(Math.abs(p-q)<.0001)continue;
  const k=(l-p)/(q-p),j=(r-p)/(q-p);
  near=Math.max(near,Math.min(k,j));far=Math.min(far,Math.max(k,j));
  if(near>far)return false
 }
 return true
}

const angles=[-.41,.41,-.18,.18,-.69,.69,-.9,.9,-1.08,1.08];
export function facadeView(h){
 if(views.has(h.id))return views.get(h.id);
 const {X,Z,roof,fore}=h;
 const targets=[];
 for(const u of [0,-X*.85,X*.85]){
  const [x,z]=inWorld(h,u,frontZ(h,u)+.25);
  for(const y of [2.15,roof*.55,roof-.54])targets.push([x,y,z])
 }
 const close=buildings.filter(a=>a!==h&&Math.abs(a.x-h.x)<126&&Math.abs(a.z-h.z)<126);
 const span=frontSpans[h.id]||h.w;
 const wide=Math.max(29,Math.min(76,span*.79),roof*1.37);
 let best;
 for(const [j,angle] of angles.entries())for(const scale of [1,.83,.63,1.21,.45])for(const rise of [.34,.19,.57,.82,1.05,1.41]){
  const d=wide*scale;
  const u=Math.sin(angle)*d,v=fore+d*Math.cos(angle);
  const y=.66*roof+rise*d;
  const [x,z]=inWorld(h,u,v),eye=[x,y,z];
  const hide=new Set();
  let cost=Math.abs(rise-.34)*9+Math.abs(scale-1)*15+Math.abs(Math.abs(angle)-.41)*6+.009*j;
  if(Math.sign(angle)!==(h.id%2?1:-1))cost+=.057;
  if(y<roof*.97)cost+=.88;
  if(roof*.89>Math.hypot(y-roof*.51,d)*.88)cost+=10;
  if(Math.abs(x)>350||Math.abs(z-CENTER)>790)cost+=384;
  if(Math.abs(angle)>1)cost+=h.w>20?13:1.8;
  for(const point of targets){
   const dx=point[0]-x,dy=point[1]-y,dz=point[2]-z;
   const dist=Math.sqrt(dx*dx+dy*dy+dz*dz);
   const range=schoolRay(eye,[dx/dist,dy/dist,dz/dist],dist);
   if(range<dist-.26)cost+=range<dist*.59?210:49;
   for(const a of close)if(crosses(a,eye,point)){
    if(!hide.has(a)){cost+=170;hide.add(a)}
    cost+=.74
   }
  }
  if(!best||cost<best.cost){
   const fov=clampLens(2*Math.atan((span*.56)/(d+.49*Z))*180/Math.PI);
   best={cost,hide:[...hide],frame:[u,y,v,0,roof*.508,Z*.44,fov]}
  }
 }
 // In narrow courts, a view along the gap between wings preserves the
 // facade. The perspective preview keeps all neighbouring geometry.
 const frames={
  11:[8,23,32,0,7,1,58],
  26:[-7,23,30,0,11,2.5,70],
  30:[-8,21,33,0,12,3,61],31:[-7,21,33,0,12,3,61]
 };
 if(frames[h.id])best={cost:0,hide:[],frame:frames[h.id]};
 views.set(h.id,best);
 return best
}
