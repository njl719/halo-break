// The shared geometry uses a right-handed frame per building. Local +z
// faces the entrance. The visible treads follow the same planes as actors.
import {storeys,venues} from './houses.mjs';
import {CENTER} from './campus.mjs';
export const LEVEL=3.57, SLAB=.21, SILL=.65, OPEN=3.16;
export const TREADS=19,TREAD_DEPTH=.312;
export const treadTop=(b,i)=>1+LEVEL*(b.n+(i+1)/TREADS);
export const treadBottom=(b,i)=>b.n?treadTop(b,i)-TREAD_DEPTH:1;
export const treadMid=(b,i)=>b.x+Math.sign(b.slope)*b.w*((i+.5)/TREADS-.5);
const rad=Math.PI/180,small=1e-5;
const grid=new Map(),cell=(x,z)=>Math.floor(x/6)+Math.floor(z/6)*256;
const none=[];
export const buildings=storeys.map(([source,title,kind,x,q,w,d,degrees,count],id)=>{
 const yaw=degrees*rad,c=Math.cos(yaw),s=Math.sin(yaw),z=CENTER+q;
 const X=w*.5,Z=d*.5,wide=w>=18.7;
 const bays=source===2?13:0,unit=bays?w/bays:0;
 const front=Array.from({length:bays},(_,i)=>{
  const x=(i-(bays-1)*.5)*unit;
  const reach=.14+1.854*(x/X)**2;
  return {x,w:unit,reach}
 });
 const fore=Z+Math.max(0,...front.map(b=>b.reach));
 // Query the canopy and the balcony even when the actor is outside the room.
 const outer=fore+1.48;
 const halfX=X*Math.abs(c)+outer*Math.abs(s),halfZ=X*Math.abs(s)+outer*Math.abs(c);
 const inner=-Z+2.44,lane=inner+1.09;
 const ramps=(wide?[1,-1]:[1]).map(sign=>{
  const length=Math.min(6.4,(wide?X-3.7:w-5.03));
  const start=-X+2.02,end=start+length;
  return {sign,start:start*sign,end:end*sign,x:(start+end)*sign*.5,z:-Z+1.26,
   length,slope:LEVEL/length*sign,low:(start-.88)*sign,high:(end+.87)*sign}
 });
 const attached=![3,7,9,10,11,12,21,22,23].includes(id);
 const h={id,source,attached,title,kind,x,z,w,d,yaw,c,s,count,X,Z,front,fore,outer,halfX,halfZ,inner,lane,ramps,wide,
  rear:wide?0:X-1.62,roof:1+LEVEL*count};
 for(let i=Math.floor((x-halfX-2)/6);i<=Math.floor((x+halfX+2)/6);i++){
  for(let j=Math.floor((z-halfZ-2)/6);j<=Math.floor((z+halfZ+2)/6);j++){
   const k=i+256*j;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(h)
  }
 }
 return h
});
export const featured=venues.map(i=>buildings[i]);
// Preserve the first three short invitation codes as curated defaults.
export const indoorVenues=[...featured,...buildings.filter(h=>!featured.includes(h))];
export const venueOf=h=>indoorVenues.indexOf(h)+1;
export const levelY=n=>1+LEVEL*n;
export const levelAt=(h,y)=>Math.max(0,Math.min(h.count,Math.floor((y-1+.26)/LEVEL)));
export function inHouse(h,x,z){
 const a=x-h.x,b=z-h.z;
 return [a*h.c-b*h.s,a*h.s+b*h.c]
}
export function inWorld(h,u,v,y=1){return [h.x+h.c*u+h.s*v,h.z-h.s*u+h.c*v,y]}
export function frontZ(h,u){
 const bays=h.front;
 if(!bays.length)return h.Z;
 const i=Math.min(bays.length-1,Math.max(0,Math.floor((u+h.X)/bays[0].w)));
 return h.Z+bays[i].reach
}
export function buildingAt(x,z,pad=0){
 for(const h of grid.get(cell(x,z))||none){
  const a=x-h.x,b=z-h.z;
  const u=a*h.c-b*h.s,v=a*h.s+b*h.c;
  if(Math.abs(u)<=h.X+pad&&v>=-h.Z-pad&&v<=frontZ(h,u)+pad)return h
 }
 return null
}
export const entrances=h=>[[0,frontZ(h,0),0,1],[h.rear,-h.Z,0,-1],[-h.X,h.lane,-1,0],[h.X,h.lane,1,0]].slice(0,h.attached?2:4);
// Floor plates are split before meshing to leave a clear stairwell. The
// long hall has two stairs. Compact buildings return via the gallery.
function layout(h){
 const {X,Z,w,d,kind,wide,inner,lane,ramps,rear}=h;
 const lib=kind==='library',dorm=kind==='dorm';
 const floors=[],all=[],bins=new Map();
 const hash=(a,b)=>Math.floor(a/2.6)+50*Math.floor(b/2.6);
 for(let n=0;n<=h.count;n++){
  const y=levelY(n),top=n===h.count,parts=[],apertures=[];
  floors.push({n,y,top,parts,apertures});
  function add(key,x,z,width,depth,base,height,slope=0){
   if(width<.001||depth<.001||height<.001)return;
   const b={key,n,x,z,w:width,d:depth,b:y+base,t:y+base+height,slope,
     l:x-width/2,r:x+width/2,f:z-depth/2,a:z+depth/2};
   parts.push(b);all.push(b);
   for(let i=Math.floor((b.l-.55)/2.6);i<=Math.floor((b.r+.55)/2.6);i++){
    for(let j=Math.floor((b.f-.55)/2.6);j<=Math.floor((b.a+.55)/2.6);j++){
     const k=i+50*j;if(!bins.has(k))bins.set(k,[]);bins.get(k).push(b)
    }
   }
  }
  const plate=(l,r,f,a)=>add(top?'roof':'slab',(l+r)*.5,(f+a)*.5,r-l,a-f,-SLAB,SLAB);
  if(!n)plate(-X,X,-Z,Z);
  else{
   let last=-X;
   for(const run of ramps){
    const left=run.x-run.length*.5,right=left+run.length;
    plate(last,left,-Z,inner);last=right
   }
   plate(last,X,-Z,inner);
   if(lib){
    // A skylit void joins the reading galleries. The low rim remains vaultable.
    const l=-2.42,r=2.42,f=inner+3.53,a=f+3.05;
    plate(-X,X,inner,f);plate(-X,l,f,a);plate(r,X,f,a);plate(-X,X,a,Z);
    for(const i of [-1,1]){
     add('well',i*r,(f+a)/2,.13,a-f,0,.72);
     add('well',0,i===1?a:f,r-l+.1,.13,0,.72)
    }
   }else plate(-X,X,inner,Z)
  }
  for(const run of ramps){
   if(!top){
    // Each flight supplies one broad-phase record and nineteen exact treads.
    add('stair',run.x,run.z,run.length,2.38,LEVEL*.5-TREAD_DEPTH,TREAD_DEPTH,run.slope);
    add('spine',run.x,inner,run.length+.06,.15,0,LEVEL-SLAB)
   }else add('well',run.x,inner,run.length+.05,.15,0,.65)
  }
  function side(axis,sign,span,offset,back){
   let fixed=(axis?X:Z)*sign-sign*.105;
   const panel=(key,a,b,y,height)=>{
    const c=(a+b)*.5;
    add(key,axis?fixed:c,axis?c:fixed,axis?.21:b-a,axis?b-a:.21,y,height)
   };
   if(top&&(axis||back||!h.front.length)){panel('rim',-span,span,0,.64);return}
   if(axis&&h.attached){panel('rear',-span,span,0,LEVEL-SLAB);return}
   const gap=axis?.91:1.18;
   function window(a,b){
    const len=b-a;
    if(len<1.6){panel('pier',a,b,0,LEVEL-SLAB);return}
    const cnt=Math.max(1,Math.round(len/(lib?3.15:3.4))),unit=len/cnt;
    const pier=Math.min(lib?.66:dorm?.55:.58,Math.max(.19,(unit-1.66)*.45));
    for(let i=0;i<cnt;i++){
     const v=a+i*unit,l=v+pier,r=v+unit-pier;
     panel('pier',v,l,0,LEVEL-SLAB);
     panel('pier',r,v+unit,0,LEVEL-SLAB);
     const end=(!h.front.length||axis||back)&&(i===0||i===cnt-1),centre=Math.abs((l+r)/2);
     const curved=!axis&&!back&&h.front.length;
     const masonry=axis&&end&&cnt>2||lib&&!axis&&(end||curved)&&centre>X-2.4;
     const glazed=curved?(lib?centre>4.5:centre<12.36||Math.round(centre/3.2)%2===1):axis?(cnt<3?i===0:!end&&i%2===0):back?centre>1.34:
       centre>1.56&&(centre<3.65||end||i%3===0);
     if(masonry){panel('buttress',l,r,0,LEVEL-SLAB);continue}
     if(glazed||r-l<1.34){panel('glazing',l,r,0,LEVEL-SLAB);continue}
     panel('sill',l,r,0,SILL);
     panel('cap',l,r,OPEN,LEVEL-SLAB-OPEN);
     apertures.push({axis,sign,at:(l+r)*.5,fixed,width:r-l,door:false})
    }
   }
   if(!back&&!axis&&h.front.length){
    // The projecting gallery uses the same bay widths from the first
    // landing to the roof. Each offset includes the return wall and plate.
    let last=0;
    const joint=(x,a,b)=>{
     if(Math.abs(b-a)<.001)return;
     add(top?'rim':'buttress',x,Z+(a+b)*.5,.192,Math.abs(a-b)+.18,0,top?.64:LEVEL-SLAB)
    };
    for(const bay of h.front){
     const l=bay.x-bay.w*.5,r=l+bay.w;
     fixed=Z+bay.reach-.105;
     plate(l,r,Z,Z+bay.reach);
     joint(l<.001-X?l+.097:l,last,bay.reach);
     if(top)panel('rim',l,r,0,.64);
     else if(n===0&&Math.abs(bay.x)<.1){
      panel('pier',l,-gap,0,LEVEL-SLAB);
      panel('pier',gap,r,0,LEVEL-SLAB);
      panel('portal',-gap,gap,2.82,LEVEL-SLAB-2.82);
      apertures.push({axis,sign,at:0,fixed,width:gap*2,door:true})
     }else window(l,r);
     last=bay.reach
    }
    joint(X-.097,last,0);
    return
   }
   const blanks=[];
   if(back)for(const r of ramps)blanks.push([r.x-r.length*.5-.13,r.x+r.length*.5+.13,false]);
   if(!n)blanks.push([offset-gap,offset+gap,true]);
   blanks.sort((a,b)=>a[0]-b[0]);
   let cursor=-span;
   for(const [l,r,pass] of blanks){
    window(cursor,l);
    if(pass){
     panel('portal',l,r,2.82,LEVEL-SLAB-2.82);
     apertures.push({axis,sign,at:offset,fixed,width:r-l,door:true})
    }else panel('rear',l,r,0,LEVEL-SLAB);
    cursor=r
   }
   window(cursor,span)
  }
  side(0,1,X,0,false);
  side(0,-1,X,rear,true);
  for(const s of [-1,1])side(1,s,Z,lane,false);
  if(top){
   if(w>14)for(const s of [-1,1])add('plant',s*(X-2.22),Z-1.37,2.34,1.08,0,1.13);
   else add('plant',X-1.64,Z-1.25,1.83,1.05,0,1.13);
   continue
  }
  // Keep all structural projections in the common render and collision plan.
  // The balcony rail never extends above the sill or across the entrance.
  if(!n){
   const gate=lib?5.62:Math.min(w*.72,6.41);
   add('awning',0,frontZ(h,0)+.42,gate+.22,.84,OPEN+.022,.174)
  }
  if(n&&(dorm||h.id===15)){
   add('balcony',0,Z+.352,w-.39,.704,-.203,.213);
   add('rail',0,Z+.622,w-.44,.123,.015,SILL-.055)
  }
  if(!h.front.length){
   // Subdivide the façade at this storey's piers. A return on an upper
   // floor may lie directly above a clear bay on the floor below.
   let last=-Infinity;
   for(const p of parts.filter(b=>b.key==='pier'&&b.z>Z-.23).sort((a,b)=>a.x-b.x)){
    if(p.x-last<1.24||p.w<.13)continue;
    last=p.x;
    const portal=h.id===2&&Math.abs(p.x)<9.47;
    const flank=dorm||[2,6,9,11,13,15].includes(h.id);
    if(!flank&&Math.abs(p.x)<X-1.18&&Math.abs(p.x)%8>2.86)continue;
    const depth=portal?.475:h.id===13?.278:.145;
    add('fin',p.x,Z+depth*.5,Math.min(p.w-.024,portal?.51:.336),depth,0,LEVEL-.01)
   }
  }
  const front=lane+1.07,room=Z-front;
  if(lib){
   for(const s of [-1,1]){
    for(let j=0;j<3;j++){
     add('shelves',s*(4.06+1.89*j),front+2.42,.59,3.43,0,2.16);
     if(j!==1)add('study',s*(4.65+j*1.44),Z-2.42,2.22,1.14,0,.96)
    }
    add('column',s*3.28,Z-4.43,.46,.46,0,LEVEL-SLAB);
    add('index',s*2.32,Z-1.43,.74,.7,0,1.3)
   }
  }else{
   // Keep a continuous public gallery, a clear centre aisle and an
   // entrance on both sides of each teaching or residential bay.
   const bays=Math.max(1,Math.floor((X-.35)/4.35)),unit=(X-.3)/bays;
   for(const s of [-1,1]){
    for(let j=0;j<bays;j++){
     const a=.3+unit*j,b=a+unit;
     if(room>3.05){
      if(j>0){
       const gap=room>5?1.58:.05;
       add('divider',s*a,front+(room-gap)*.5,.14,room-gap,0,LEVEL-SLAB)
      }
      const innerEdge=a+(j===0?1.29:.19),outer=b-1.72;
      if(outer-innerEdge>1.14)add('divider',s*(innerEdge+outer)/2,front,outer-innerEdge,.17,0,LEVEL-SLAB)
     }
     if(dorm){
      if(room>2.65){
       add('bunk',s*(a+1.8),Z-2.62,1.03,2.18,0,1.95);
       if(unit>5.15)add('locker',s*(b-.67),Z-1.93,1.01,.65,0,2.01)
      }else add('lowbed',s*((a+b)*.5-.33),Z-.92,2.15,1.04,0,.78)
     }else if(room>3.7){
      for(let j=0;j<(room>6?2:1);j++)
       add('desk',s*(a+unit*.54),Z-1.74-j*2.03,Math.min(2.4,unit-2.61),1.09,0,.92);
      if(room>6)add('console',s*(a+unit*.5),front+1.04,2.09,.73,0,1.11)
     }else add('desk',s*((a+b)*.5+(X<5.4?-.18:.36)),Z-.89,Math.min(2.66,unit-2.48),.92,0,.92)
    }
   }
  }
 }
 h.plan={floors,all,bins,hash};return h.plan
}
export const planOf=h=>h.plan||layout(h);

// Select the highest supporting tread and the lowest soffit touched by the actor.
const nearest=(h,u,v,r)=>{const p=planOf(h);return r>.55?p.all:p.bins.get(p.hash(u,v))||none};
const overlap=(b,u,v,r)=>u+r>b.l+small&&u-r<b.r-small&&v+r>b.f+small&&v-r<b.a-small;
const treadAt=(b,u,dr)=>Math.max(0,Math.min(TREADS-1,Math.floor((.5+((u-b.x)*Math.sign(b.slope)+dr)/b.w)*TREADS)));
const upper=(b,u,r)=>b.slope?treadTop(b,treadAt(b,u,r-small)):b.t;
const lower=(b,u,r)=>b.slope?treadBottom(b,treadAt(b,u,-r+small)):b.b;

export function houseFloor(x,z,cap,r,current){
 const nearby=grid.get(cell(x,z));
 if(!nearby)return current;
 for(const h of nearby){
  const a=x-h.x,b=z-h.z,u=h.c*a-h.s*b,v=h.s*a+h.c*b;
  if(Math.abs(u)>h.X+r||(v>h.outer+r||v< -h.Z-r))continue;
  for(const item of nearest(h,u,v,r)){
   if(!overlap(item,u,v,r))continue;
   const t=upper(item,u,r);
   if(t>current&&t<=cap+.0005)current=t
  }
 }
 return current
}
export function houseCeiling(x,z,head,r,cap=100){
 const near=grid.get(cell(x,z));
 if(!near)return cap;
 for(const h of near){
  const a=x-h.x,b=z-h.z,u=h.c*a-h.s*b,v=h.s*a+h.c*b;
  if(Math.abs(u)>h.X+r||(v>h.outer+r||v< -h.Z-r))continue;
  for(const item of nearest(h,u,v,r)){
   if(!overlap(item,u,v,r))continue;
   const y=lower(item,u,r);
   if(y>=head-.002&&y<cap)cap=y
  }
 }
 return cap
}
export function localClear(h,u,v,y,height,r,step){
 let up=y,down=Infinity;
 for(const item of nearest(h,u,v,r)){
  if(!overlap(item,u,v,r))continue;
  const t=upper(item,u,r);
  if(t<=y+step+.0002){up=Math.max(up,t);continue}
  down=Math.min(down,lower(item,u,r));
  if(up+height>down+.002)return false
 }
 return up+height<=down+.002
}
export function houseClear(x,z,y,height,r,step){
 const near=grid.get(cell(x,z));
 if(!near)return true;
 for(const h of near){
  const a=x-h.x,b=z-h.z,u=h.c*a-h.s*b,v=h.s*a+h.c*b;
  if(Math.abs(u)<=h.X+r&&v<=h.outer+r&&v>=-h.Z-r&&!localClear(h,u,v,y,height,r,step))return false
 }
 return true
}
// Movement is resolved in the building frame to preserve the tangential
// velocity on rotated walls. World geometry has already constrained q.
export function hallSlide(q,x0,z0,height,r){
 const near=grid.get(cell(q.x,q.z));
 if(!near)return 0;
 let hit=0;
 for(const h of near){
  const dx=q.x-h.x,dz=q.z-h.z,tx=dx*h.c-dz*h.s,tz=dx*h.s+dz*h.c;
  if(Math.abs(tx)>h.X+r+.02||(tz>h.outer+r+.02||tz< -h.Z-r-.02))continue;
  const u0=(x0-h.x)*h.c-(z0-h.z)*h.s,v0=(x0-h.x)*h.s+(z0-h.z)*h.c;
  let u=tx,v=tz;
  const lift=q.ground?.323:.002;
  // Sweep to the contact point so a takeoff against a sill never leaves
  // a frame-sized gap. This also applies to low ceilings during a jump.
  for(let axis=0;axis<2;axis++){
   const test=axis?t=>localClear(h,u,t,q.y,height,r,lift):t=>localClear(h,t,v0,q.y,height,r,lift);
   let a=axis?v0:u0,b=axis?v:u;
   if(Math.abs(a-b)<1e-9||test(b))continue;
   for(let k=0;k<6;k++){const mid=(a+b)*.5;if(test(mid))a=mid;else b=mid}
   if(axis)v=a;else u=a;
   hit|=1<<axis
  }
  if(hit){
   q.x=h.x+u*h.c+v*h.s;q.z=h.z-u*h.s+v*h.c;
   q.contact=hit;q.wallYaw=h.yaw
  }
 }
 return hit
}
function intersect(x,y,z,vx,vy,vz,l,r,f,a,b,t,limit){
 let low=0,high=limit;
 if(Math.abs(vx)<1e-9){if(x<l||x>r)return limit}
 else{
  const A=(l-x)/vx,B=(r-x)/vx;
  low=Math.max(low,Math.min(A,B));high=Math.min(high,Math.max(A,B));if(low>high)return limit
 }
 if(Math.abs(vz)<1e-9){if(z<f||z>a)return limit}
 else{
  const A=(f-z)/vz,B=(a-z)/vz;
  low=Math.max(low,Math.min(A,B));high=Math.min(high,Math.max(A,B));if(low>high)return limit
 }
 if(Math.abs(vy)<1e-9){if(y<b||y>t)return limit}
 else{
  const A=(b-y)/vy,B=(t-y)/vy;
  low=Math.max(low,Math.min(A,B));high=Math.min(high,Math.max(A,B))
 }
 return low<=high?low:limit
}
export function houseRay(o,dir,limit){
 const y=o[1],vy=dir[1];
 for(const h of buildings){
  const dx=o[0]-h.x,dz=o[2]-h.z;
  if(Math.abs(dx)>h.halfX+Math.abs(dir[0])*limit||Math.abs(dz)>h.halfZ+Math.abs(dir[2])*limit)continue;
  const x=dx*h.c-dz*h.s,z=dx*h.s+dz*h.c;
  const vx=h.c*dir[0]-h.s*dir[2],vz=h.s*dir[0]+h.c*dir[2];
  if(intersect(x,y,z,vx,vy,vz,-h.X,h.X,-h.Z,h.outer,.79,h.roof+1.15,limit)>=limit)continue;
  for(const floor of planOf(h).floors){
   if(floor.y-.22>y+Math.max(0,limit*vy)||floor.y+LEVEL<y+Math.min(0,limit*vy))continue;
   for(const b of floor.parts){
    if(!b.slope&&(b.b>y+Math.max(0,limit*vy)||b.t<y+Math.min(0,limit*vy)))continue;
    if(b.slope){
     const base=levelY(b.n),half=b.w/(2*TREADS);
     if(intersect(x,y,z,vx,vy,vz,b.l,b.r,b.f,b.a,base-.125,base+LEVEL,limit)>=limit)continue;
     for(let i=0;i<TREADS;i++){
      const m=treadMid(b,i);
      limit=intersect(x,y,z,vx,vy,vz,m-half,m+half,b.f,b.a,treadBottom(b,i),treadTop(b,i),limit)
     }
    }else limit=intersect(x,y,z,vx,vy,vz,b.l,b.r,b.f,b.a,b.b,b.t,limit)
   }
  }
 }
 return limit
}
