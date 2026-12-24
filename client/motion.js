
import {smoothPath,contactPose} from '../client/smoothing.mjs';
// Arrival-time jitter is absorbed on a small monotone timeline. Remote
// velocities are visual hints and never decide HP, team or identity.
function pushSample(e,p,direct,at,sender,reset){
 if(reset||!e.track||e.direct!==direct||at-e.stamp>725||Math.abs(feetOf(p)-feetOf(e.target))>2.35||
    Math.hypot(p[0]-e.target[0],p[2]-e.target[2])>3.2){
  e.track=[];e.offset=at-sender;e.jitter=0;e.period=direct?40:178
 }
 const last=e.track[e.track.length-1];
 if(last){
  const gap=sender-last.sender;
  if(gap<=0){if(at-last.time<2)return}
  else if(gap<660){
   e.jitter+=.17*(Math.min(Math.abs(gap-at+e.stamp),90)-e.jitter);
   e.period+=.21*(gap-e.period)
  }
 }
 e.offset=Math.min(at-sender,e.offset+.8);
 let time=clamp(sender+e.offset,at-(direct?65:185),at);
 if(last)time=Math.max(last.time+.1,time);
 e.track.push({time,sender,v:p});
 if(e.track.length>9)e.track.shift()
}
function boundedCubic(a,b,va,vb,t,span){
 const d=b-a;
 if(Math.abs(d)<.0001)return a;
 const t2=t*t,t3=t2*t;
 const m=clamp(va*span/d,0,2),n=clamp(vb*span/d,0,2);
 return a+d*((3*t2-2*t3)+m*(t3-2*t2+t)+n*(t3-t2))
}
// Extrapolate from one sample on one clock. The previous two-stage forecast
// could subtract travelled distance during a gap, making a runner slide back.
function glide(seconds,limit){
 const ease=limit*.3,threshold=limit-ease*.5;
 if(seconds<=threshold)return Math.max(0,seconds);
 const u=clamp((seconds-threshold)/ease);
 return threshold+ease*u*(1-.5*u)
}
function angleDelta(delta){return Math.atan2(Math.sin(delta),Math.cos(delta))}
function poseAt(e,now){
 const buffer=e.track;
 if(!buffer?.length)return e.target;
 // Small jitter buffers for peers. Account for part of the relay follow
 // time while keeping the entire extrapolation bounded by one horizon.
 const lag=e.direct?clamp(e.jitter*.24,1,9):clamp(e.jitter*.28-18,-18,8);
 const renderAt=now-lag;
 while(buffer.length>2&&buffer[1].time<renderAt)buffer.shift();
 const a=buffer[0],b=buffer[1];
 if(!b||b.time<=renderAt){
  const last=b||a,v=last.v;
  const age=Math.max(0,(renderAt-last.time)/1000);
  const horizon=glide(age,e.direct?.119:.258);
  {
   const q=lakeBody(v[0],v[2],feetOf(v),currentMap);
   if(v[13]>.001){
    q.ground=false;
    const gap=b?Math.max(.012,(b.time-a.time)/1000):0;
    q.vy=gap?clamp((feetOf(v)-feetOf(a.v))/gap-9.3*gap,-14,13.25):0
   }
   const steps=Math.max(1,Math.ceil(horizon*60)),h=horizon/steps;
   for(let i=0;i<steps;i++)advanceBody(q,h*v[11],h*v[12],h,v[6],false,false);
   // Stop extrapolating horizontal motion in a long gap but let a jumper land.
   for(let t=0,extra=Math.min(1.96,age-horizon);!q.ground&&t<extra;t+=1/30)
    advanceBody(q,0,0,Math.min(extra-t,1/30),v[6],false,false);
   const pose=v.slice();
   pose[0]=q.x;pose[2]=q.z;pose[1]=q.y+1.72-.59*v[6];pose[13]=q.air;
   return walkable(pose,NET_RADIUS)?pose:v
  }

 }
 if(renderAt<=a.time)return a.v;
 const span=(b.time-a.time)/1000,f=clamp((renderAt-a.time)/(1000*span)),p=a.v,q=b.v,res=p.slice();
 for(let i=0;i<res.length;i++){
  if(i===0||i===2)res[i]=boundedCubic(p[i],q[i],p[i?12:11],q[i?12:11],f,span);
  else if(i===3)res[i]=p[i]+angleDelta(q[i]-p[i])*f;
  else if(i===5||i===10)res[i]=q[i];
  else res[i]+=(q[i]-p[i])*f
 }
 contactPose(res,currentMap);
 return smoothPath(p,res,currentMap)?res:q
}
function chaseRate(e,p,t,dt){
 const delta=Math.hypot(t[0]-p[0],t[2]-p[2]);
 if(delta>3.15)return 1;
 const speed=Math.max(8.7,Math.hypot(t[11],t[12])+1.7,Math.min(15,Math.max(0,delta-1.26)*9+6));
 return Math.min(1-Math.exp(-dt*(e.direct?49:13.5)),speed*dt/Math.max(.01,delta))
}
// Heading must stay responsive while a dash or a collision limits translation.
function followPose(e,p,t,dt){
 const rate=chaseRate(e,p,t,dt),before=p.slice();
 const angular=1-Math.exp(-dt*(e.direct?47:23)),body=1-Math.exp(-dt*(e.direct?38:21));
 for(let i=0;i<p.length;i++){
  const delta=t[i]-p[i];
  if(i===3)p[i]+=angleDelta(delta)*angular;
  else if(i===4)p[i]+=delta*angular;
  else if(i===5||i===10)p[i]=t[i];
  else p[i]+=delta*(i===0||i===2?rate:body)
 }
 if(t[13]===0)contactPose(p,currentMap);
 if(Math.abs(feetOf(before)-feetOf(t))>2.35||!smoothPath(before,p,currentMap)){p[0]=t[0];p[1]=t[1];p[2]=t[2];p[6]=t[6];p[13]=t[13]}
}
