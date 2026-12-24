// This rig never enters hit detection. The two pelican outfits use the same pose packet.
function beat(x,from,to){
 const u=clamp((x-from)/(to-from));return u*u*(3-2*u)
}
const bellCurve=(x,mid,width)=>Math.exp(-(((x-mid)/width)**2));
const exchangeHeight=x=>beat(x,.18,1.29)-beat(x,3.11,4.22);
const exchangeArc=x=>Math.sin(pi*exchangeHeight(x));
function rideBear(a,p,dt,t,act){
 const {parts:m,hold,show,chest,hips,travel}=a,pace=travel.pace,duck=p[6];
 const gait=travel.bear,stamp=Math.sin(2*gait),breath=Math.sin(2.3*t);
 const age=act?.age??-1;
 const lift=exchangeHeight(age);
 const jump=Math.sin(pi*lift),up=beat(lift,.47,.97);
 const shrink=beat(lift,0,.46),settle=bellCurve(age,1.345,.077)+bellCurve(age,4.245,.081);
 const brace=bellCurve(age,.141,.083)+bellCurve(age,3.05,.07);
 const saunter=.013*breath+pace*(.014+.024*stamp);
 const nod=up*(.037*Math.sin(7*t)+.105*settle);
 const bear=m.bearRoot;
 hips.position.y=0;
 chest.rotation.set(.033*pace+.14*duck+.083*brace+.057*settle,
  .043*Math.sin(1.7*t)*Number(show)-.17*jump,.016*Math.sin(gait)*pace+.012*Math.sin(2.2*t)-.067*jump);
 chest.position.set(-.138*jump,(saunter-.239*duck)*(1-lift)+.152*jump-.487*beat(lift,.19,.8)-.062*settle-.057*brace,-.016*pace);
 m.head.rotation.x+=.013*breath-.103*duck-.119*jump+nod;
 m.head.rotation.y+=jump*.39;
 m.head.rotation.z*=act?.37:1;
 m.fringe.rotation.x=.041*Math.sin(t*2.81)+.072*stamp*pace-.26*jump+.071*nod;
 m.fringe.rotation.z=.05*Math.cos(t*2.68)+.105*jump;
 m.cape.rotation.x=.038*Math.sin(4*t)+.201*pace+.242*jump;
 m.cape.rotation.z=.038*Math.cos(3.13*t)-.124*jump;
 m.pose.rotation.x=.029*Math.sin(t*2.8)-.135*pace-.371*jump-.185*up;
 m.pose.rotation.z=.017*breath+.061*jump;
 const release=beat(lift,.012,.155);
 m.reins.visible=release<.995;
 m.reins.scale.set(1,1-release,1-release);
 for(const s of [-1,1]){
  const boot=m['stirrup'+s];
  boot.rotation.x=.067*pace*Math.sin(gait+.23)*s*(1-lift)-s*.18*jump;
  boot.position.x=s*(.27-.135*up);
  boot.rotation.z=-.109*s*up;
  m['tack'+s].visible=release<.53
 }
 hold.visible=!show;hold.position.set(-.157,1.236,.497);hold.scale.setScalar(.79);
 m.bearBody.position.y=.623+saunter-.026*brace;
 m.bearSaddle.position.y=.679+saunter-.026*brace;
 m.bearHead.position.y=.83+saunter+.012*Math.sin(t*2.3-.8);
 m.bearHead.rotation.set(.025*Math.sin(t*2.49)+.045*stamp*pace-.254*jump+.106*settle,
   (show?.246+.091*Math.sin(t*1.67):.032)+.107*up,.057*Math.sin(t*2.48)+.102*up*Math.sin(5*t));
 const happy=!!a.mood&&(up>.35||!act)||Math.sin(2.14*t)>.997;
 m.bearEyes.visible=!happy;m.bearSmile.visible=happy;
 for(const s of [-1,1])for(const side of [-1,1]){
  const leg=m['bearLeg'+s+'x'+side],paw=m['bearPaw'+s+'x'+side];
  const phase=gait+(s===side?0:pi)+side*.264;
  const swing=pace*Math.cos(phase),stride=pace*Math.max(0,Math.sin(phase));
  const angle=.441*swing*travel.forward+.26*travel.air*side+jump*(.48*Math.sin(2.06*t+phase)-side*.13);
  leg.rotation.x=angle;leg.rotation.z=s*(.027*pace+.132*jump)-.224*swing*travel.side;
  leg.scale.y=1+.77*(1-Math.cos(angle))-.193*stride-.127*jump-.135*travel.air;
  paw.rotation.x=-angle+.264*stride+.19*jump
 }
 // Sample the animated crown in the common hip coordinate system. The paws
 // stay attached when a player rotates the scene or photographs the pair.
 m.head.updateMatrix();chest.updateMatrix();
 const seat=V(0,.478,-.027).applyMatrix4(m.head.matrix).applyMatrix4(chest.matrix);
 bear.position.set(lift*seat.x+.893*jump,lift*seat.y+.646*jump,seat.z*lift-.428*jump);
 const size=1-.59*shrink;
 bear.scale.set(size*(1+.048*brace),size*(1-.08*brace-.054*settle),size);
 bear.quaternion.copy(chest.quaternion).multiply(m.head.quaternion);
 bear.quaternion.slerp(bearRest,1-up);
 bear.rotateX(.227*Math.sin(2*pi*lift));bear.rotateZ(-.29*jump);
 bear.rotateY(-.623*jump+.182*up);
 m.bearSaddle.visible=shrink<.96
}
const bearRest=new T.Quaternion();
