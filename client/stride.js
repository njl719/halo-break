// A world-space gait follows the displayed path. A pose packet describes the
// camera, so vertical camera shake never drives a heel through the floor.
const dampTo=(a,b,rate,dt)=>a+(b-a)*(-Math.expm1(-rate*dt));
const gaitKeys=['pace','forward','side','switching','turn','air','land','lift','step','pedal','wheel','bear','drive','equip'];
function stillStride(){
 return {pace:0,forward:0,side:0,switching:0,turn:0,air:0,land:0,lift:0,step:0,pedal:0,wheel:0,bear:0,drive:0,equip:0}
}
function strideState(a,p,dt){
 const q=a.travel??=stillStride();
 if(a.playback)return q;
 const [x,,z,yaw]=p,show=a.show;
 if(q.gun!=null&&q.gun!==p[5])q.equip=1;
 q.gun=p[5];q.equip*=Math.exp(-dt*14);
 const dx=x-q.x,dz=z-q.z,dist=Math.hypot(dx,dz);
 const valid=!show&&dt>0&&dist<Math.max(1.25,22*dt);
 const vx=valid?dx/dt:show||q.x==null?p[11]:0;
 const vz=valid?dz/dt:show||q.z==null?p[12]:0;
 const speed=Math.min(9,Math.hypot(vx,vz));
 const sin=Math.sin(yaw),cos=Math.cos(yaw);
 const forward=(-vx*sin-vz*cos)/Math.max(.52,Math.hypot(vx,vz));
 const side=(vz*sin-vx*cos)/Math.max(.52,Math.hypot(vx,vz));
 const turn=dt&&q.yaw!=null?angleDelta(yaw-q.yaw)/dt:0;
 const lift=p[13],ground=1-beat(lift,.008,.18);
 if(q.lift>lift&&lift<.046&&q.peak>.15){
  q.land=clamp(q.peak+.2);q.peak=0
 }
 q.peak=Math.max(q.peak||0,lift);
 q.land*=Math.exp(-dt*13);q.air=dampTo(q.air,1-ground,23,dt);
 q.lift=lift;
 q.turn=dampTo(q.turn,clamp(turn*.15,-1,1),15,dt);
 q.forward=dampTo(q.forward,forward,19,dt);
 q.side=dampTo(q.side,side,19,dt);
 q.drive=dampTo(q.drive,speed,23,dt);
 const amount=clamp(q.drive/4.8,0,1.16);
 q.pace=dampTo(q.pace,amount*(1-.86*q.air),24,dt);
 q.switching=dampTo(q.switching,clamp((speed-5.3)/3),10,dt);
 const d=speed*dt*ground;
 q.step+=d*(3.03-.48*q.switching+.38*p[6]);
 q.bear+=d*2.43;
 const auto=show&&!a.preview;
 const drive=auto?1.82*dt:d*forward*2.01;
 q.pedal+=drive;
 q.wheel+=auto?drive*1.64:d*forward/.303;
 q.x=x;q.z=z;q.yaw=yaw;
 return q
}
// Bind one extra joint at each ankle. Static vertex weights are shared by
// every copy of this look, while the two bone transforms belong to the actor.
function ankleRig(a,s){
 const parts=a.parts,leg=parts['leg'+s],boot=parts['boot'+s];
 const base=boot||leg,height=leg.position.y,thigh=boot?-boot.position.y:0;
 const ankle=boot?.129:.083,shin=height-ankle-thigh;
 const root=new T.Bone(),joint=new T.Bone();joint.position.y=-shin;
 const bind=new T.Matrix4(),inv=new T.Matrix4().makeTranslation(0,shin,0);
 const bones=new T.Skeleton([root,joint],[bind,inv]);
 for(const child of [...base.children]){
  if(!child.isMesh)continue;
  const g=child.geometry,v=g.attributes.position;
  if(!g.attributes.skinIndex){
   const index=new Uint16Array(4*v.count),weights=new Float32Array(4*v.count);
   for(let i=0;i<v.count;i++){
    const y=v.getY(i)+shin;
    const weight=1-beat(y,boot?-.024:-.012,boot?.101:.102);
    index[4*i+1]=1;weights[4*i]=1-weight;weights[4*i+1]=weight
   }
   g.setAttribute('skinIndex',new T.Uint16BufferAttribute(index,4));
   g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
  }
  const skin=new T.SkinnedMesh(g,child.material);
  skin.bind(bones,bind);
  if(!g.boundingSphere)g.computeBoundingSphere();
  skin.boundingSphere=g.boundingSphere.clone();skin.boundingSphere.radius+=.31;
  base.remove(child);base.add(skin)
 }
 root.add(joint);base.add(root);
 return {leg,boot,joint,height,thigh,shin,ankle,s,bones}
}
function resetAnkles(a){
 if(!a.legs)return;
 for(const l of a.legs){
  l.joint.quaternion.identity();l.leg.position.y=l.height;l.leg.scale.setScalar(1)
 }
}
function retireRig(a){
 if(!a)return;
 stopGesture(a);
 if(a.legs)for(const leg of a.legs)leg.bones.dispose();
 if(a.laugh)releaseLaugh(a);
 a.root.removeFromParent()
}
function walkLegs(a,q,low){
 if(!a.legs)a.legs=[ankleRig(a,-1),ankleRig(a,1)];
 const {pace,forward,side,step,air,land}=q;
 const vertical=.047*pace+.043*pace*Math.cos(step)**2+.052*land;
 const duck=low*.545;
 a.hips.position.y-=vertical;
 for(const {leg,boot,joint,height,thigh,shin,ankle,s} of a.legs){
  const phase=step+(s<0?Math.PI:0),swing=Math.max(0,-Math.sin(phase));
  const reach=pace*Math.cos(phase)*(1-.67*low);
  const rise=pace*(.122+.037*q.switching)*swing**1.49+air*(.126+.051*s);
  const sideStep=Math.max(-.1,s*side*reach*.229);
  const lateral=s*(sideStep+.014+.042*low+.026*air);
  const ahead=forward*reach*.346+(boot?.308:.24)*low+air*(s*.154-.032);
  const tuck=boot?.16*low+.026*land:.035*low;
  leg.position.y=height+tuck;
  const y=Math.max(.06,height+tuck-ankle-duck-vertical-rise);
  const h=Math.hypot(y,lateral),d=Math.hypot(h,ahead);
  const roll=Math.atan2(lateral,y),pitch=-Math.atan2(ahead,h);
  if(boot){
   const k=clamp(d/(thigh+shin),1,1.1);
   const length=clamp(d/k,Math.abs(thigh-shin)+.002,thigh+shin);
   const cos=(length*length-thigh*thigh-shin*shin)/(2*thigh*shin);
   const beta=Math.acos(clamp(cos,-1,1));
   const angle=pitch-Math.atan2(shin*Math.sin(beta),thigh+shin*Math.cos(beta));
   leg.rotation.set(angle,0,roll,'ZXY');
   leg.scale.setScalar(k);
   boot.rotation.x=beta;
   joint.quaternion.copy(leg.quaternion).multiply(boot.quaternion).invert()
  }else{
   leg.rotation.set(pitch,0,roll,'ZXY');
   leg.scale.set(1,clamp(d/shin,.19,1.14),1);
   joint.quaternion.copy(leg.quaternion).invert()
  }
  joint.rotateX(.201*swing*pace+.164*air)
 }
}


// The turntable uses the same joint solver as a match, with a short loop
// through acceleration, a jump, lateral steps, reverse and a crouch.
function runTrial(on){
 const actor=booth.actor;
 if(!actor)return;
 const b=$('trial');
 if(on){
  const act=actorTap(actor);
  if(act)releaseGesture(actor,act);
  actor.preview??={elapsed:0,weight:0};
  actor.preview.ending=false;
  if(booth.zoom>1.07)updateLens(1)
 }else if(actor.preview)actor.preview.ending=true;
 b.textContent=on?'停下':'试跑';
 b.setAttribute('aria-pressed',String(on))
}
function previewPose(a,slot,dt){
 const p=[0,0,0,0,0,slot,0,0,0,0,0,0,0,0,0];
 const anim=a.preview;
 // Let the rider land or the performer settle before starting a stride.
 if(!anim||(!anim.ending&&taps.has(a)))return p;
 const x=anim.elapsed=(anim.elapsed+dt)%7.2;
 const ramp=anim.weight=dampTo(anim.weight,anim.ending?0:1,anim.ending?21:12,dt);
 if(ramp<.008&&anim.ending){
  a.preview=null;resetAnkles(a);return p
 }
 const mid=(lo,hi,t=.32)=>ramp*(beat(x,lo,lo+t)-beat(x,hi,hi+t));
 const run=mid(0,2.78),sprint=mid(.94,2.13);
 const lift=clamp((x-1.454)/.721);
 p[11]=4.45*(mid(2.741,3.39)-mid(3.46,4.16));
 p[12]=-4.47*run-3.29*sprint+3.65*mid(4.12,5.34);
 p[9]=Math.min(1,Math.hypot(p[11],p[12])/5.25);
 p[6]=mid(5.61,6.31);
 p[13]=ramp*1.15*lift*(1-lift);
 p[14]=sprint;
 return p
}
$('trial').onclick=()=>{
 if(!booth.open||booth.lineup||booth.film)return;
 runTrial(!booth.actor.preview||booth.actor.preview.ending===true)
};
