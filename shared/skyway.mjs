import {SCHOOL,campusExtras,schoolClear,schoolSoffit,schoolFloor,schoolRay} from './campus.mjs';
import {houseFloor,houseClear,houseRay,hallSlide,houseCeiling} from './interiors.mjs';
import {sizes,originals,expand} from './wings.mjs';
// Lake Circuit. The lake models are scenery, while every playable surface,
// route, and obstruction uses the same metre-based geometry on both peers.
export const LAKE = 3;
export const MID = -12.7, DECK = 4.6, HALF_X = 16, HALF_Z = 25;
export const RADIUS = .31, EYE = 1.72, DUCK = .59, GRAVITY = 18.6;
// Allow for poses rounded to millimetres before network transport.
export const NET_RADIUS=RADIUS-.003;
export const FLY = 13.25;
export const lakeSolids = [], springs = [];
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
// x, z, width, depth, top at centre, underside, finish, longitudinal slope.
function solid(x,z,w,d,top,finish,bottom=.90,slope=0){
  lakeSolids.push([x,MID+z,w,d,top,bottom,finish,slope]);
}
solid(0,0,14.6,4.6,DECK,'bridge',DECK-.46);
for(const s of [1,-1]){
  solid(s*16.16,0,.32,50.64,2.08,'boundary');
  solid(0,s*25.16,32,.32,2.08,'boundary');
  // The open centre accommodates the full height of a running jump below.
  solid(s*10,0,5.4,11,DECK,'terrace');
  solid(-s*10,10.5*s,4,10,2.8,'slope',.90,-.36*s);
  for(let j=0;j<4;j++)
    solid(s*10,s*(13.9-2.3*j),3.56,1.96,1+.72*(j+1),'vault');
  solid(s*5.94,1.78*s,1.85,.58,DECK+1.14,'parapet',DECK);
  solid(s*10.93,-1.12*s,1.65,2.65,DECK+1.84,'upper',DECK);
  solid(s*1.13,-1.65*s,1.82,.83,DECK+.73,'bench',DECK);
  // Crosses on either side of the bridge split the lower sight lines.
  solid(-s*4.32,s*4.86,3.36,1.92,3.39,'brick');
  solid(s*1.95,s*6.65,2.7,1.65,2.33,'stone');
  solid(-s*1.42,s*12.45,3.34,2.78,3.86,'brick');
  solid(s*2.64,s*15.86,1.82,2.65,2.36,'stone');
  solid(-s*5.8,s*17.69,3.03,1.65,3.35,'brick');
  solid(s*1.8,s*19.25,3.45,1.55,2.61,'stone');
  solid(s*13.12,s*18.4,2.83,2.44,3.34,'brick');
  solid(-s*13.67,s*9.88,1.37,2.9,2.46,'stone');
  solid(s*14.76,s*3.8,1.34,2.65,2.13,'stone');
  // Spring arcs land in the open gaps in the upper parapets.
  springs.push({x:s*4.68,z:MID+s*9.24,sign:s,r:1.21});
}
export const courses=[...originals.map((core,id)=>expand(id,core,MID)),lakeSolids,campusExtras];
export const topAt = (b,z) => b[4]+(b[7]||0)*clamp(z-b[1],-b[3]/2,b[3]/2);
export const inside = (b,x,z,r=0) => Math.abs(x-b[0])<b[2]*.5+r && Math.abs(z-b[1])<b[3]*.5+r;
export const feetOf = p => p[1]-EYE+DUCK*p[6];
// A bridge has two valid supports at identical horizontal coordinates.
export function supportAt(x,z,ceiling=20,r=.018,map=LAKE,explore=false){
  let y=map===SCHOOL?schoolFloor(x,z,ceiling,r):1;
  if(!explore)for(const b of courses[map]){
    if(b[6]==='boundary'||!inside(b,x,z,r))continue;
    const top=topAt(b,z);
    if(top<=ceiling+.0005&&top>y)y=top;
  }
  return map===SCHOOL?houseFloor(x,z,ceiling,r,y):y;
}
export function lakePoint(p,map){
  if(!sizes[map])return false;
  const [w,d]=sizes[map];
  return Math.abs(p[0])<=w-.28 && Math.abs(p[2]-MID)<=d-.28 && p[1]>=1.96 && p[1]<=(map===SCHOOL?68.5:9.64);
}
export function lakeClear(p,r,map=LAKE){
  const full=p.length===15, crop=full?p[6]:p.length===4?p[3]:null;
  const foot=crop==null?p[1]-1.1:p[1]-EYE+DUCK*crop;
  if(foot<.914)return false;
  if(map===SCHOOL&&!houseClear(p[0],p[2],foot,p[1]+.25-foot,r,.095))return false;
  if(map===SCHOOL&&!schoolClear(p[0],p[2],foot,p[1]+.25-foot,r,.095))return false;
  for(const b of courses[map]){
    if(!inside(b,p[0],p[2],r))continue;
    if(foot<topAt(b,p[2])-.086&&p[1]+.268>b[5]+.01)return false;
  }
  return true;
}
export function lakeRange(o,v,map=LAKE,explore=false,limit=1800){
  let range=map===SCHOOL?schoolRay(o,v,limit):Math.min(100,limit);
  // Intersect the four side planes, bottom, then the (possibly inclined) roof.
  if(!explore)for(const b of courses[map]){
    let lo=0,hi=range;
    for(const i of [0,2]){
      const delta=b[i/2]-o[i],h=b[2+i/2]/2;
      if(Math.abs(v[i])<1e-9){
        if(Math.abs(delta)>h){hi=-1;break}
      }else{
        const t=delta/v[i],r=h/Math.abs(v[i]);
        lo=Math.max(lo,t-r);hi=Math.min(hi,t+r);
      }
    }
    if(lo>hi)continue;
    if(v[1]>1e-9)lo=Math.max(lo,(b[5]-o[1])/v[1]);
    else if(v[1]<-1e-9)hi=Math.min(hi,(b[5]-o[1])/v[1]);
    else if(o[1]<b[5])continue;
    const delta=b[4]+b[7]*(o[2]-b[1])-o[1],slope=v[1]-b[7]*v[2];
    if(slope>1e-9)hi=Math.min(hi,delta/slope);
    else if(slope< -1e-9)lo=Math.max(lo,delta/slope);
    else if(delta<0)continue;
    if(lo<=hi)range=lo;
  }
  return map===SCHOOL?houseRay(o,v,range):range;
}
export function lakeBody(x,z,y=1,map=LAKE,explore=false){
  const support=supportAt(x,z,y+.052,RADIUS,map,explore);
  const on=Math.abs(support-y)<.059;
  return {x,z,map,explore,y:on?support:y,vy:0,ground:on,grace:on?.086:0,flight:0,sign:0,
    padLock:0,landed:0,air:Math.min(1,Math.max(0,y-support)),launched:false,jumped:false};
}
function slide(q,axis,delta,height){
  if(Math.abs(delta)<1e-10)return false;
  const map=q.map,step=q.ground?.213:.002;
  const name=axis?'z':'x',limit=sizes[map][axis],center=axis?MID:0;
  const prev=q[name],next=prev+delta;
  q[name]=clamp(next,center-limit+RADIUS+.002,center+limit-RADIUS-.002);
  let hit=q[name]!==next;
  if(map===SCHOOL&&!schoolClear(q.x,q.z,q.y,height,RADIUS,q.ground?.515:.003)){
    // Resolve the contact point independently of the frame duration.
    let from=prev,to=q[name];
    for(let i=0;i<7;i++){
      q[name]=(from+to)*.5;
      if(schoolClear(q.x,q.z,q.y,height,RADIUS,q.ground?.515:.003))from=q[name];else to=q[name]
    }
    q[name]=from;return true;
  }
  if(!q.explore)for(const b of courses[map]){
    if(!inside(b,q.x,q.z,RADIUS))continue;
    if(q.y+height<=b[5]+.0001||q.y+step>=topAt(b,q.z))continue;
    // Catch a jump on an uphill plane. The side face may be metres away
    // when a lateral step already started above the same ramp.
    if(axis&&b[7]&&inside(b,q.x,prev,RADIUS)&&q.y>=topAt(b,prev)-.004)continue;
    const edge=b[axis]-Math.sign(delta)*(b[axis+2]*.5+RADIUS+.001);
    q[name]=clamp(edge,Math.min(prev,q[name]),Math.max(prev,q[name]));
    hit=true;
  }
  return hit;
}
// Integrate in substeps of at most 1/120 s for players and 1/60 s for bots.
// Inputs are horizontal displacements, not velocities. The return bits
// mean blocked x/z, allowing the caller to clear its own velocity.
export function advanceBody(q,dx,dz,h,duck,jump,auto=true){
  const map=q.map,height=2.036-DUCK*duck;
  q.launched=false;q.jumped=false;q.landed=0;
  q.padLock=Math.max(0,q.padLock-h);
  if(jump&&(q.ground||q.grace>0)){
    q.vy=6.1;q.grace=0;q.ground=false;q.jumped=true;
  }
  if(q.flight>0){
    // Keep the forward launch predictable. Lateral input steers the arc.
    dz=-q.sign*8.22*h;
    dx*=.61;q.flight=Math.max(0,q.flight-h);
  }
  const x0=q.x,z0=q.z;
  q.contact=0;
  let blocked=+slide(q,0,dx,height)+2*slide(q,1,dz,height);
  if(map===SCHOOL){
    const hit=hallSlide(q,x0,z0,height,RADIUS);
    // Resolving a local wall can move both world axes. Retest the final
    // position against terrain and cover before selecting a floor.
    if(hit){
      const valid=(x,z)=>{
        if(!schoolClear(x,z,q.y,height,RADIUS,q.ground?.515:.003))return false;
        if(!houseClear(x,z,q.y,height,RADIUS,q.ground?.323:.002))return false;
        if(!q.explore)for(const b of courses[map]){
          if(inside(b,x,z,RADIUS)&&q.y+height>b[5]+.0001&&q.y+(q.ground?.213:.002)<topAt(b,z))return false
        }
        return true
      };
      if(!valid(q.x,q.z)){
        let t=0,s=1;
        const a=q.x-x0,b=q.z-z0;
        for(let j=0;j<7;j++){
          const m=(s+t)/2;
          if(valid(x0+a*m,z0+b*m))t=m;else s=m
        }
        q.x=x0+a*t;q.z=z0+b*t;blocked=3
      }
    }
  }
  const was=q.ground;
  const floor=supportAt(q.x,q.z,q.y+(was?(map===SCHOOL?.515:.214):.004+Math.abs(dz)*.36),RADIUS,map,q.explore);
  let y=q.y+q.vy*h-.5*GRAVITY*h*h;
  q.vy-=GRAVITY*h;
  if(map===SCHOOL&&(y>q.y||!was)){
    // Releasing crouch mid-jump can move the head above the previous
    // soffit. Search from the shortest valid body, then limit ascent or
    // expansion without forcing the feet below their current support.
    const minHead=q.y+2.036-DUCK-.005;
    const bridge=schoolSoffit(q.x,q.z,RADIUS,minHead);
    const under=houseCeiling(q.x,q.z,minHead,RADIUS,bridge>=minHead?bridge:100);
    if(y+height>under){y=Math.max(floor,under-height);q.vy=Math.min(0,q.vy)}
  }
  if(y>q.y){
    if(!q.explore)for(const b of courses[map]){
      if(b[5]<q.y+height-.002||!inside(b,q.x,q.z,RADIUS))continue;
      if(y+height>b[5]){y=b[5]-height;q.vy=0}
    }
  }
  if((q.vy<=0||floor>y+.0001)&&(y<=floor+.0001||was&&q.y-floor<(map===SCHOOL?.516:.215))){
    q.landed=was?0:Math.max(0,-q.vy);
    y=floor;q.vy=q.flight=0;q.ground=true;q.grace=.086;
  }else{
    q.ground=false;q.grace=Math.max(0,q.grace-h);
  }
  q.y=y;
  if(auto&&map===LAKE&&q.ground&&q.padLock===0&&q.y<1.02){
    for(const pad of springs){
      if((q.x-pad.x)**2+(q.z-pad.z)**2>pad.r**2)continue;
      q.vy=FLY;q.sign=pad.sign;q.flight=1.026;q.ground=false;
      q.padLock=1.45;q.launched=true;q.grace=0;break;
    }
  }
  q.air=q.ground?0:clamp(q.y-floor,.026,1);
  return blocked;
}
