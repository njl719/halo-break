// A game-space grid sampled from the owner's full model. The client and
// the authoritative room share identical terrain, cover and bridge tests.
import {unzlibSync} from 'three/addons/libs/fflate.module.js';
import {buildVolumes} from './volumes.mjs';
import {elevation,decks,terrain,profile,volumes,trunks} from './school-data.mjs';
export const SCHOOL=4,CENTER=-12.7,FIELD_W=720,FIELD_D=1600;
const HALF=360,LENGTH=800,UNDER=6.83,TOP=7.4;
export function inflateGrid(src,length){
 const bytes=unzlibSync(Uint8Array.from(atob(src),c=>c.charCodeAt(0)));
 const arr=new Uint8Array(length);
 let off=0;
 for(let i=0;i<bytes.length;i+=3){
  const end=off+bytes[i+1]+256*bytes[i+2];
  if(bytes[i])arr.fill(bytes[i],off,end);
  off=end
 }
 if(off!==length)throw Error('Incomplete terrain');
 return arr
}
let ground,terrainHeights,span,land,structure,grove;
export function schoolTrees(){
 if(grove)return grove;
 const bytes=unzlibSync(Uint8Array.from(atob(trunks),c=>c.charCodeAt(0)));
 if(bytes.length%6!==0)throw Error('Incomplete planting data');
 grove=[];
 for(let i=0;i<bytes.length;i+=6){
  const x=(bytes[i]+256*bytes[i+1])/32-HALF;
  const z=(bytes[i+2]+256*bytes[i+3])/32-LENGTH+CENTER;
  grove.push({x,z,r:bytes[i+4]/50,h:bytes[i+5]/16})
 }
 return grove
}
export function schoolField(){
 if(!ground){
  const n=FIELD_W*FIELD_D;
  ground=inflateGrid(elevation,n);span=inflateGrid(decks,n);land=inflateGrid(terrain,n);
  terrainHeights=inflateGrid(profile,n);structure=buildVolumes(volumes,CENTER,schoolTrees())
 }
 return {ground,span,land}
}
const xCell=x=>Math.floor(x+HALF),zCell=z=>Math.floor(z-CENTER+LENGTH);
export function floorKind(x,z){
 if(!ground)schoolField();
 return land[zCell(z)*FIELD_W+xCell(x)]||0
}
export function schoolFloor(x,z,ceiling=80,r=.24){
 if(!ground)schoolField();
 const x0=Math.max(0,xCell(x-r)),x1=Math.min(FIELD_W-1,xCell(x+r));
 const z0=Math.max(0,zCell(z-r)),z1=Math.min(FIELD_D-1,zCell(z+r));
 const bridge=ceiling>=TOP-.001;
 let h=0;
 for(let a=z0;a<=z1;a++){
  for(let i=FIELD_W*a+x0,end=FIELD_W*a+x1;i<=end;i++){
   if(terrainHeights[i]>h)h=terrainHeights[i];
   if(bridge&&span[i])h=Math.max(h,25.6)
  }
 }
 return structure.floor(x,z,r,ceiling,1+h*.25)
}
export function schoolSoffit(x,z,r,head=1.0025){
 if(!ground)schoolField();
 const limit=structure.underside(x,z,r,head,100);
 if(head>UNDER+.002||Math.abs(x+27)>7.2+r||Math.abs(z-CENTER-154)>43+r)return limit;
 const x0=xCell(x-r),x1=xCell(x+r),z0=zCell(z-r),z1=zCell(z+r);
 for(let a=z0;a<=z1;a++)for(let i=a*FIELD_W+x0;i<=a*FIELD_W+x1;i++){
  if(span[i])return Math.min(limit,UNDER)
 }
 return limit
}
export function schoolClear(x,z,feet,height,r,allowance){
 const cap=feet+allowance;
 const ground=schoolFloor(x,z,cap,r);
 if(ground>cap+.0001)return false;
 return Math.max(feet,ground)+height<=schoolSoffit(x,z,r,cap+.003)+.002
}
// Traverse cells in ray order. Do not approximate the bridge as a column.
export function schoolRay(o,v,far){
 if(!ground)schoolField();
 far=structure.trace(o,v,far);
 const sx=v[0]>0?1:-1,sz=v[2]>0?1:-1;
 const x=o[0]+HALF,z=o[2]-CENTER+LENGTH;
 let i=Math.floor(x),j=Math.floor(z),at=0;
 const tx=v[0]===0?Infinity:1/Math.abs(v[0]),tz=v[2]===0?Infinity:1/Math.abs(v[2]);
 let ax=v[0]===0?Infinity:Math.abs(i+(sx>0?1:0)-x)*tx;
 let az=v[2]===0?Infinity:Math.abs(j+(sz>0?1:0)-z)*tz;
 while(i>=0&&i<FIELD_W&&j>=0&&j<FIELD_D&&at<far){
  const id=j*FIELD_W+i,end=Math.min(ax,az,far);
  if(terrainHeights[id]||span[id]){
   const ya=o[1]+v[1]*at,yb=o[1]+v[1]*end,top=1+terrainHeights[id]*.25;
   if(ya<=top)return at;
   if(span[id]){
    if(ya>=UNDER&&ya<=TOP)return at;
    if(ya>TOP&&yb<=TOP)return (TOP-o[1])/v[1];
    if(ya<UNDER&&yb>=UNDER)return (UNDER-o[1])/v[1]
   }
   if(yb<=top)return (top-o[1])/v[1]
  }
  if(ax<az){at=ax;ax+=tx;i+=sx}else{at=az;az+=tz;j+=sz}
 }
 return far
}
// Additional climbable training structures on open athletic grounds.
export const campusExtras=[];
function block(x,z,w,d,y,kind,underside=.9,slope=0){
 campusExtras.push([x,z+CENTER,w,d,y,underside,kind,slope])
}
for(const s of [-1,1]){
 block(s*360.14,0,.28,1600,1.4,'boundary');block(0,s*800.14,720,.28,1.4,'boundary');
}


// Changing the active district never moves a live player or closes a lane.
import {campusDistricts,schoolPlaces} from './places.mjs';
export {campusDistricts,schoolPlaces};
export const schoolFocus=turn=>campusDistricts[(Math.max(1,turn||1)-1)%campusDistricts.length];
// Boundaries fall between consecutive supply windows. A short round stays
// in its starting district. A five-minute round visits all four.
export const districtChanges=[84000,168000,231000];
export function sectorTurn(turn,seconds,elapsed){
 if(seconds!==300)return turn;
 for(const mark of districtChanges)if(elapsed>=mark)turn++;
 return turn
}
export function activeDistrict(room,now){
 return room?.mapId===SCHOOL?sectorTurn(room.turn,room.seconds,now-room.began):room?.turn
}
// Low seating and planters mark the local skirmish spaces.
for(const [i,[x,q]] of campusDistricts.entries()){
 for(const s of [-1,1]){
  const put=(a,b,...p)=>block(x+a*s,q+b*s,...p);
  put(5.9,4.36,2.45,2.04,1.72,'vault');
  put(5.9,2.01,2.45,2.16,2.44,'vault');
  put(5.9,-.64,2.72,2.7,3.16,'brick');
  put(10.37,3.33,1.32,4.65,3.47,'brick');
  put(10.37,-3.92,1.4,3.71,3.15,'brick');
  put(2.1,3.54,1.52,2.54,i%2?2.47:3.24,i%2?'stone':'brick');
  put(10.64,-.53,1.66,1.49,1.71,'vault');
  put(1,-6.56,3.38,1.1,2.28,'stone')
 }
}
