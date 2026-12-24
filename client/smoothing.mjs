import {feetOf,supportAt,NET_RADIUS} from '../shared/skyway.mjs';
import {walkable} from '../shared/combat.mjs';

// Reject an interpolation through a wall, a balcony or a solid floor. A
// discontinuity falls back to an observed sample, never a midpoint in stone.
export function smoothPath(p,q,map){
 const dy=feetOf(q)-feetOf(p),dx=q[0]-p[0],dz=q[2]-p[2];
 if(Math.abs(dy)>2.35||Math.abs(dx)>3.2||Math.abs(dz)>3.2)return false;
 const parts=Math.ceil(Math.max(Math.hypot(dx,dz),Math.abs(dy))/.092);
 const floorWalk=p[13]<.06&&q[13]<.06;
 for(let j=1;j<parts;j++){
  const t=j/parts,x=p[0]+dx*t,z=p[2]+dz*t,crouch=p[6]+(q[6]-p[6])*t;
  let y=feetOf(p)+dy*t;
  if(floorWalk){
   const level=supportAt(x,z,y+.27,NET_RADIUS,map);
   if(Math.abs(level-y)<.27)y=level
  }
  if(!walkable([x,y+1.72-.59*crouch,z,crouch],NET_RADIUS,map))return false
 }
 return walkable(q,NET_RADIUS,map)
}
export function contactPose(p,map){
 if(p[13]>.063)return p;
 const feet=feetOf(p),floor=supportAt(p[0],p[2],feet+.265,NET_RADIUS,map);
 if(Math.abs(feet-floor)<.265)p[1]=floor+1.72-.59*p[6];
 return p
}
