import {schoolPlaces,CENTER} from './campus.mjs';
import {schoolPath,walkSegment} from './university-nav.mjs';

// Walk from the south gate to the lakeshore in one session. Keep the blue
// footbridge on this itinerary even if the ground route is a little shorter.
export const itinerary=[10,9,8,6,7,5,4,0,3,1,2,11,12,13];
const crossing=[[-31.5,220],[-31.5,187.8],[-27,185.8],[-27,122],[-31.5,120],[-31.5,89]].map(([x,q])=>[x,q+CENTER]);
const south=crossing[0],north=crossing.at(-1);
const stop=i=>[schoolPlaces[i][1],schoolPlaces[i][2]+CENTER];
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function route(a,t){
 const b=stop(t.order[t.i]);
 if(t.order[t.i-1]===7&&a[1]>north[1]+1.4){
  let best=Infinity,leg=0;
  for(let i=0;i+1<crossing.length;i++){
   const p=projection(a,crossing[i],crossing[i+1]);
   if(p.d<=best){best=p.d;leg=i}
  }
  if(best<1.91&&a[1]<=south[1]+.33){
   return [a,...crossing.slice(leg+1,-1),...schoolPath(north,b)]
  }
  if(a[1]>CENTER+154)return [...schoolPath(a,south),...crossing.slice(1,-1),...schoolPath(north,b)]
 }
 return schoolPath(a,b)
}
function projection(p,a,b){
 const x=b[0]-a[0],z=b[1]-a[1];
 const u=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*z)/(x*x+z*z||1)));
 return {d:Math.hypot(p[0]-a[0]-x*u,p[1]-a[1]-z*u),u}
}
export function beginTour(x,z,order=itinerary){
 const t={order,i:0,path:[],last:null,distance:0};
 advanceTour(t,x,z);
 return t
}
export function advanceTour(t,x,z){
 const a=[x,z];
 if(t.i>=t.order.length)return false;
 let arrived=false;
 if(distance(a,stop(t.order[t.i]))<2.75){
  t.i++;t.path=[];arrived=true;
  if(t.i===t.order.length){t.distance=0;return true}
 }
 let p=t.path;
 if(p.length<2){
  t.path=p=route(a,t);t.last=a
 }
 // Replan on a genuine detour, not an ordinary turn or a few centimetres
 // of controller drift. Leave the view direction under player control.
 if(projection(a,p[0],p[1]).d>2.1&&distance(a,t.last)>1.5){
  t.path=p=route(a,t);t.last=a
 }
 while(p.length>2){
  const along=projection(a,p[1],p[2]);
  const deckTurn=crossing.includes(p[1])&&p[1]!==south&&p[1]!==north;
  if(distance(a,p[1])>.18&&!(along.d<.26&&along.u>.04)&&(deckTurn||!walkSegment(a,p[2])))break;
  // A shortcut begins at the current position, not at the skipped node.
  // Otherwise a straight walk can look like a detour and reverse itself.
  p.shift();p[0]=a;t.last=a
 }
 t.distance=distance(a,p[1]);
 for(let i=2;i<p.length;i++)t.distance+=distance(p[i-1],p[i]);
 return arrived
}
