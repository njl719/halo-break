import {inWorld,levelY} from '../shared/interiors.mjs';
import {lakeClear,lakeRange,supportAt} from '../shared/skyway.mjs';
import {SCHOOL} from '../shared/campus.mjs';

// Give a roof visit an outward view of the grounds. Keep the indoor entry
// centred on its open bay, including the view used by the window tutorial.
export function visitPose(h,n){
 const y=levelY(n);
 const [x,z]=inWorld(h,0,h.Z-1.11);
 const entry={x,z,y,yaw:h.yaw,pitch:-.061};
 if(n!==h.count)return entry;
 let pose=entry,score=-Infinity;
 const pitch=-Math.min(.407,Math.max(.258,Math.atan2(y+1.12,54)));
 const cp=Math.cos(pitch),sp=Math.sin(pitch);
 // Start beside a parapet. A centre stairwell or an adjoining tower may
 // obstruct one side, so test all four facades before choosing the view.
 const pi=Math.PI,reach=68;
 const edges=[
  [0,h.Z-1.51,pi,9],[0,-h.Z+1.51,0,2],
  [h.X-1.51,0,-pi*.5,0],[-h.X+1.51,0,pi*.5,0]
 ];
 for(const [sx,sz,angle,priority] of edges)for(const offset of [0,-.43,.43]){
  const [u,v]=inWorld(h,sx||offset*h.X,sz||offset*h.Z);
  const eye=[u,y+1.72,v];
  if(!lakeClear([...eye,0],.36,SCHOOL)||Math.abs(supportAt(u,v,y+.015,.36,SCHOOL,true)-y)>.02)continue;
  for(const turn of [0,.32,-.32,.71,-.71]){
   const yaw=h.yaw+angle+turn;
   let s=priority-4*Math.abs(offset)-3*Math.abs(turn);
   for(const shift of [0,-.356,.356,-.72,.72]){
    const a=yaw+shift;
    const d=lakeRange(eye,[-Math.sin(a)*cp,sp,-Math.cos(a)*cp],SCHOOL,true,reach);
    const weight=shift===0?3:1;
    s+=weight*(Math.min(d,57)/5-(d<12?22:d<25?6:0))
   }
   if(s>score){score=s;pose={x:u,y,z:v,yaw,pitch}}
  }
 }
 return pose
}
