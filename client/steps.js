import {SHOW_LENGTH,leadPose,pawTarget,footTarget,spotlight} from '../client/encore.mjs';
// The original portrait has a single, rigid mesh for both arms. Replace it
// on the podium only. Reuse the coat, boots, face, mask and ringed tail.
let pocketKit;
function makePocketKit(){
 const root=new T.Group(),ball=new T.SphereGeometry(1,20,13);
 function round(g,c,x,y,z,a,b,d){
  const m=mesh(g,ball,c,x,y,z);m.scale.set(a,b,d);return m
 }
 const sleeve=group(root),arm=group(root),paw=group(root),finger=group(root);
 // +Y follows the line from the shoulder to the elbow, in metres.
 const teal=0x246160,fur=0x665246,mitt=0x271f28,cuff=0xf6973e;
 round(sleeve,fur,0,.218,0,.091,.158,.091);
 round(sleeve,teal,0,.052,0,.119,.162,.124);
 cyl(sleeve,teal,0,.093,0,.122,.128,'y',24);
 cyl(sleeve,0x143b40,0,.149,0,.123,.034,'y',24);
 cyl(sleeve,0x93d8b6,0,.13,0,.1235,.012,'y',24);
 round(arm,fur,0,.106,0,.099,.188,.098);
 round(arm,0x52423f,0,.193,0,.081,.126,.084);
 cyl(arm,mitt,0,.212,0,.093,.086,'y',22);
 cyl(arm,cuff,0,.203,0,.094,.035,'y',22);
 cyl(arm,0xffda79,0,.212,0,.0943,.008,'y',22);
 round(paw,mitt,0,0,0,.104,.101,.084);
 for(let n=-1;n<=1;n++){
  const h=n===0?.067:.052;
  round(paw,0x332a30,n*.057,h,.039,.044,.066,.058);
  round(paw,0xa0746c,n*.058,h+.012,.088,.023,.029,.01)
 }
 round(paw,0x30212a,-.084,.013,.049,.054,.067,.051);
 round(paw,0x805658,0,-.013,.084,.043,.033,.009);
 round(finger,mitt,0,.091,0,.038,.117,.043);
 round(finger,0xad8170,0,.169,.033,.022,.027,.012);
 for(const part of [paw,arm,sleeve,finger])bake(part);
 const knee=group(root);
 round(knee,0x282c3e,0,.002,.01,.111,.103,.114);
 round(knee,0x1a2635,0,.005,.077,.096,.08,.063);
 round(knee,0x205459,0,.005,.098,.082,.064,.049);
 round(knee,0xeec780,0,.015,.146,.028,.006,.003);
 bake(knee);
 const heart=group(root);
 const outline=new T.Shape();
 outline.moveTo(0,-.127);
 outline.bezierCurveTo(-.11,-.041,-.181,.016,-.134,.09);
 outline.bezierCurveTo(-.096,.148,-.032,.122,0,.076);
 outline.bezierCurveTo(.042,.129,.104,.14,.137,.086);
 outline.bezierCurveTo(.175,.018,.111,-.043,0,-.127);
 for(const [tint,z,scale,lit] of [[0xffad7b,-.016,1.11,true],[0xd5234f,0,1,false],[0xff4164,.019,.91,true]]){
  const g=new T.ExtrudeGeometry(outline,{depth:.023,bevelSize:.009,bevelThickness:.012,bevelSegments:3,curveSegments:10});
  mesh(heart,g,tint,0,0,z,lit).scale.setScalar(scale)
 }
 round(heart,0xffefcf,-.087,.066,.053,.029,.012,.008).rotation.z=.52;
 bake(heart);
 pocketKit={sleeve,arm,paw,finger,heart,knee}
}
const chestAxis=V(0,1,0);
function leadArms(a){
 if(a.gloves)return a.gloves;
 if(!pocketKit)makePocketKit();
 const attach=name=>{const m=pocketKit[name].clone();a.chest.add(m);return m};
 a.token=attach('heart');
 a.legs=[ankleRig(a,-1),ankleRig(a,1)];
 for(const leg of a.legs){leg.pad=pocketKit.knee.clone();leg.boot.add(leg.pad)}
 a.gloves=[-1,1].map(s=>{
  const hand=attach('paw'),index=pocketKit.finger.clone();
  hand.scale.x=s;hand.add(index);index.position.set(-.036,.038,.018);
  return {s,hand,index,upper:attach('sleeve'),lower:attach('arm'),origin:V(s*.218,1.219,.002),elbow:V(),axis:V(),pole:V()}
 });
 return a.gloves
}
function putSleeve(bone,p,z,axis){
 axis.subVectors(z,p);
 bone.position.copy(p);bone.scale.y=axis.length()/.302;
 bone.quaternion.setFromUnitVectors(chestAxis,axis.normalize())
}
function danceArms(a,q){
 const {reach,heart,end}=q;
 const pairs=leadArms(a);
 a.parts.pose.visible=false;
 a.token.visible=heart>.001;
 a.token.position.set(0,1.113+.069*reach,.537+.109*reach);
 a.token.rotation.set(-.066,-.05,.044*q.tail);
 a.token.scale.setScalar(Math.max(.001,heart));
 for(const {s,hand,index,upper,lower,origin,elbow,axis,pole} of pairs){
  const point=pawTarget(q,s),grip=hand.position.set(point.x,point.y,point.z);
  const d=Math.min(.61,axis.subVectors(grip,origin).length());
  axis.normalize();grip.copy(origin).addScaledVector(axis,d);
  // Project the pole on the plane perpendicular to the upper limb.
  // The elbow swings out while the paw turns toward the audience.
  pole.set(.76*s,-1,-.56);
  pole.addScaledVector(axis,-axis.dot(pole)).normalize();
  elbow.lerpVectors(origin,grip,.5).addScaledVector(pole,Math.sqrt(Math.max(.0001,.305**2-d*d*.25)));
  putSleeve(upper,origin,elbow,axis);putSleeve(lower,elbow,grip,axis);
  hand.rotation.set(.018+.188*q.jump,-s*(.13+.236*end),s*(point.roll-.327*point.point-.118*q.walk));
  index.visible=point.point>.062;
  index.scale.y=Math.max(.02,point.point);
 }
}
function danceFeet(a,q){
 for(const {leg,boot,pad,joint,thigh,shin,height,ankle,s} of a.legs){
  const step=footTarget(q,s),dx=step.x;
  const drop=height-ankle+q.bob-step.up;
  const along=Math.hypot(dx,drop),reach=Math.hypot(along,step.forward);
  const length=thigh+shin;
  const scale=clamp(reach/length,1,1.076);
  const beta=Math.acos(clamp(((reach/scale)**2-thigh**2-shin**2)/(2*thigh*shin),-1,1));
  const angle=-Math.atan2(step.forward,along)-Math.atan2(shin*Math.sin(beta),thigh+shin*Math.cos(beta));
  leg.scale.setScalar(scale);
  leg.rotation.set(angle,0,Math.atan2(dx,drop),'ZXY');
  boot.rotation.x=beta;pad.rotation.x=-beta*.53;
  joint.quaternion.copy(leg.quaternion).multiply(boot.quaternion).invert();
  joint.rotateX(step.toe);joint.rotateY(.114*s)
 }
}
function leadDance(a,q){
 const {parts:m,hips,chest}=a;
 hips.position.set(q.sway,q.bob+q.floorLift,0);
 hips.rotation.y=q.turn;
 chest.rotation.set(q.bend,q.twist,q.lean,'YXZ');
 // The imported chest uses a pivot at the soles. Rebase turns at the belt.
 chest.position.set(0,-.756,0).applyQuaternion(chest.quaternion);chest.position.y+=.756;
 m.head.rotation.set(q.nod,-q.twist*.74+.114+q.gaze,q.headTilt);
 m.happy.visible=q.closed;m.face.visible=!q.closed;
 m.tail.rotation.set(.172*q.jump,.196+.635*q.tail,.28*q.tail+.21*q.pump);
 danceArms(a,q);danceFeet(a,q)
}

const encoreTitles={4:'笑到收刀',5:'踏焰回旋',6:'尾巴打个拍',7:'重磅落地',8:'单轮巡游',9:'雪原巡礼'};
const encoreLines={4:'等我笑完，再来一局！',5:'这阵风，送给你！',6:'我真的特别爱你',7:'这次，地面没事吧？',8:'签收一下，今天的胜利！',9:'这局，给坐骑加餐！'};
const performanceAngles={4:-.636,5:-.379,6:-.092,7:-.308,8:-1.025,9:-.784};
const encoreBase=[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];
function stagePose(a,t,dt,dance,quiet){
 const k=a.index,{parts:m,hips,chest}=a;
 const q=leadPose(t,quiet);
 const spin=t<.45&&!quiet&&dance?-.579*(1-beat(t,0,.431)):0;
 const theta=performanceAngles[k]+spin;
 const x=dance?t:menuClock;
 let act;
 if(dance&&!quiet&&k===9&&x>=1.97&&x<6.54)act={age:x-1.97};
 encoreBase[5]=k===4?5:0;
 a.celebration=0;a.smiling=dance?1:0;
 a.root.position.set(0,0,0);a.root.rotation.set(0,theta,0);
 a.mood=dance?1:0;
 animateEdition(a,encoreBase,quiet?0:dt,quiet?0:x,act);
 if(k===6&&dance){leadDance(a,q);return q}
 if(!dance||quiet)return q;
 const {b,walk,pump,jump,tail}=q,rock=Math.cos(b*pi)*walk;
 const hop=(x,from,to)=>{const u=clamp((x-from)/(to-from));return 4*u*(1-u)};
 const bow=(x,from,to)=>beat(x,from,from+.42)-beat(x,to-.46,to);
 const end=beat(t,8.09,8.57);
 if(k===4){
  const age=t-1.479;
  laughPose(a,age>=0&&age<5.04?{age,weight:1}:null);
  const flip=beat(b,13.45,15.29);
  a.root.rotation.y+=.156*rock+2*pi*flip;
  hips.position.y=.032*(1-pump)+.162*hop(b,13.54,15.18);
  if(!a.laugh)chest.rotation.z+=.063*tail;
 }else if(k===5){
  const turn=beat(b,4.21,6.18)+beat(b,12.32,14.08);
  const lift=hop(b,4.24,6.12)+jump;
  const thrust=bow(b,1.41,3.4)+bow(b,8.73,10.81)+end;
  hips.rotation.y=2*pi*turn+.129*rock;
  hips.position.y+=.307*lift;
  chest.rotation.z+=.091*rock;
  m.pose.rotation.z+=.565*lift-.37*thrust+.193*tail;
  m.ribbon.rotation.z=-.334*lift-.143*rock;
  for(const s of [-1,1]){
   const bend=(.562-.319*s)*lift+.352*Math.max(0,s*rock);
   m['leg'+s].rotation.x=-bend;m['boot'+s].rotation.x=bend*1.38
  }
 }else if(k===7){
  const up=hop(b,3.02,4.88)+hop(b,11.52,13.91),impact=bellCurve(b,5.09,.207)+bellCurve(b,14.08,.213);
  const bend=impact*.253+.13*pump-.213*up;
  hips.position.y=.324*up-.06*impact+.028*(1-pump);
  chest.rotation.set(bend,.38*rock,.057*rock);
  chest.position.set(0,-.92,0).applyQuaternion(chest.quaternion);chest.position.y+=.92;
  m.head.rotation.x+=.156*impact-.076*end;m.head.rotation.y-=.138*rock;
  m.pose.rotation.z=.157*tail-.097*end;
  for(const s of [-1,1]){
   const lift=.662*up+.293*Math.max(0,s*rock);
   m['leg'+s].rotation.x=-lift;m['boot'+s].rotation.x=lift*1.39
  }
 }else if(k===8){
  const lift=bow(b,1.87,5.21)+bow(b,9.84,13.36)+.388*end;
  const alpha=lift*(.458+.055*tail);
  hips.rotation.x=-alpha;
  hips.position.y=.303*(1-Math.cos(alpha))+.487*Math.sin(alpha);
  hips.position.z=.303*Math.sin(alpha)+.487*(Math.cos(alpha)-1);
  a.root.rotation.y+=.239*rock+2*pi*beat(b,6,9.24);
  m.head.rotation.x+=.63*alpha;m.scarf.rotation.y+=.276*tail;
 }else{
  a.root.rotation.y+=.172*rock+.756*beat(b,13.3,14.96)-.64*beat(b,15.61,17.12);
  m.fringe.rotation.x+=.086*rock;
  m.bearHead.rotation.z+=.096*tail
 }
 return q
}
