// The grin follows the beak. Rasterize the forward surface of the actual
// sculpt once, then interpolate depth as the lips open on each syllable.
function cheekDepth(part){
 const n=112,depth=new Float32Array(n*n),f=(n-1)/.36;
 for(const {geometry:g} of part.children){
  const p=g.getAttribute('position'),idx=g.index.array;
  const x=i=>(p.getX(i)+.18)*f,y=i=>(p.getY(i)+part.position.y-1.59)*f;
  for(let k=0;k<idx.length;k+=3){
   const a=idx[k],b=idx[k+1],c=idx[k+2],x0=x(a),y0=y(a),x1=x(b),x2=x(c),y1=y(b),y2=y(c);
   const lo=Math.max(0,Math.ceil(Math.min(x0,x1,x2))),hi=Math.min(n-1,Math.max(x0,x1,x2));
   const low=Math.max(0,Math.ceil(Math.min(y0,y1,y2))),high=Math.min(n-1,Math.max(y0,y1,y2));
   const det=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);
   if(!det||lo>hi||low>high)continue;
   for(let j=low;j<=high;j++)for(let i=lo;i<=hi;i++){
    const u=((i-x0)*(y2-y0)-(x2-x0)*(j-y0))/det;
    const v=((x1-x0)*(j-y0)-(i-x0)*(y1-y0))/det;
    if(u<-.0001||v<-.0001||u+v>1.0001)continue;
    const slot=j*n+i;
    depth[slot]=Math.max(depth[slot],p.getZ(a)*(1-u-v)+p.getZ(b)*u+p.getZ(c)*v)
   }
  }
 }
 return (x,y)=>{
  const u=(x+.18)*f,v=(y-1.59)*f,i=Math.floor(u),j=Math.floor(v);
  const k=j*n+i,a=u-i,b=v-j;
  return (1-b)*((1-a)*depth[k]+a*depth[k+1])+b*((1-a)*depth[k+n]+a*depth[k+n+1])
 }
}
function flexMesh(w,h,mat,wrap=false){
 const g=new T.BufferGeometry(),index=[],size=w*h*3;
 const points=new T.BufferAttribute(new Float32Array(size),3).setUsage(T.DynamicDrawUsage);
 const rgb=new T.BufferAttribute(new Float32Array(size),3);
 for(let y=0;y<h-1;y++)for(let x=0;x<w-(wrap?0:1);x++){
  const a=y*w+x,b=y*w+(x+1)%w;
  index.push(a,b,a+w,b,b+w,a+w)
 }
 g.setIndex(index);g.setAttribute('position',points);g.setAttribute('color',rgb);
 const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;
 return {mesh,points,rgb,update:()=>{points.needsUpdate=true;g.boundingSphere=null}}
}
function laughingMouth(chest,part){
 const depth=cheekDepth(part),cols=39;
 const rows=[0,.042,.063,.116,.197,.209,.232,.38,.505,.604,.62,.758,.892,.966,1];
 const tones=[0x8d3c18,0x542010,0xf7dba5,0xfffbe6,0xfff6d2,0x441722,0x2c1220,0x2e0e1d,0x571528,0x731629,0xd93244,0xf76a69,0xff7d62,0x842719,0x5a1c17];
 const strip=flexMesh(cols,rows.length,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
 chest.add(strip.mesh);
 for(let j=0;j<rows.length;j++)for(let i=0;i<cols;i++){
  const u=2*i/(cols-1)-1;
  const color=new T.Color(tones[j]).lerp(new T.Color(0x4c160f),Math.abs(u)**5);
  color.toArray(strip.rgb.array,(j*cols+i)*3)
 }
 return (open,smile)=>{
  for(let i=0;i<cols;i++){
   const u=2*i/(cols-1)-1,x=(.08+.038*smile+.012*open)*u;
   const round=Math.sqrt(Math.max(.001,1-u*u));
   const edge=1.827+.02*u*u*smile-.021*smile;
   const high=edge+(.003+.03*open)*round;
   const low=edge-(.008+.128*open)*round**1.44;
   for(let j=0;j<rows.length;j++){
    const v=rows[j]+(j>=9&&j<=12?.278*u*u*(1-rows[j])/.4:0);
    const y=high+(low-high)*v;
    strip.points.setXYZ(j*cols+i,x,y,depth(x,y)+.0038)
   }
  }
  strip.update()
 }
}
// A transported normal frame keeps the elbow smooth through the inward sweep.
function openArm(parent,s){
 const n=25,q=14,arm=flexMesh(q,n,paintFor('clay'),true);
 arm.mesh.geometry.setAttribute('normal',new T.BufferAttribute(new Float32Array(q*n*3),3).setUsage(T.DynamicDrawUsage));
 const normals=arm.mesh.geometry.getAttribute('normal');
 parent.add(arm.mesh);
 const start=s<0?[[-.2,1.45,.036],[-.409,1.442,.099],[-.617,1.408,.259],[-.661,1.392,.39],[-.607,1.399,.517]]:
 [[.208,1.45,.02],[.416,1.376,.043],[.575,1.263,.171],[.506,1.144,.385],[.355,1.008,.555]];
 const from=start.map(x=>V(...x)),ctrl=start.map(x=>V(...x)),centers=Array.from({length:n},()=>V());
 const curve=new T.CatmullRomCurve3(ctrl),u=V(),v=V(),axis=V(),delta=V(),target=V();
 for(let i=0;i<n;i++){
  const p=i/(n-1);
  const gold=new T.Color(0xffc133).lerp(new T.Color(0xf1a62a),p*.61).lerp(new T.Color(0x885025),beat(p,.68,.998));
  for(let j=0;j<q;j++)gold.toArray(arm.rgb.array,3*(i*q+j))
 }
 return (fold,hand,pulse)=>{
  ctrl[0].set(.228*s,1.433,.046);
  ctrl[1].set(.451*s,1.345-.029*pulse,.109);
  ctrl[2].set((.536+.027*pulse)*s,1.142-.013*pulse,.257);
  ctrl[3].set(.418*s,hand.y+.004,.4);
  for(let i=0;i<4;i++)ctrl[i].lerp(from[i],1-fold);
  ctrl[4].copy(hand).add(target.set(.038*s*fold,.001,-.009));
  for(let i=0;i<n;i++)curve.getPoint(i/(n-1),centers[i]);
  u.set(0,1,0);
  for(let i=0;i<n;i++){
   const p=i/(n-1),r=.131-.011*p-.061*beat(p,.65,1)-.032*beat(p,.882,1);
   axis.subVectors(centers[Math.min(n-1,i+1)],centers[Math.max(0,i-1)]).normalize();
   v.crossVectors(axis,u).normalize();u.crossVectors(v,axis);
   for(let j=0;j<q;j++){
    const phi=2*pi*j/q;
    delta.copy(u).multiplyScalar(Math.cos(phi)).addScaledVector(v,Math.sin(phi));
    delta.toArray(normals.array,3*(i*q+j));
    delta.multiplyScalar(r).add(centers[i]).toArray(arm.points.array,3*(i*q+j))
   }
  }
  normals.needsUpdate=true;arm.update()
 }
}
const giggleTimes=[.31,.63,.89,1.11,1.33,1.57,1.81,2.19,2.37,2.65,2.95,3.19,3.53];
// Recycle deformation buffers at the end of a performance. The same
// costume may appear six times in an end-of-round photo.
const laughPool=[];
function newLaugh(){
 const surface=collections.get(4).laughCore.prefab.clone();
 surface.position.copy(collections.get(4).laughCore.origin);
 for(const child of surface.children)child.geometry=child.geometry.clone();
 return {...buildLaugh({laughCore:surface}),surface}
}
function attachLaugh(a){
 const props=a.laugh=laughPool.pop()||newLaugh();
 a.parts.laughCore.children.forEach((k,i)=>k.geometry=props.surface.children[i].geometry);
 a.chest.add(props.root);
 return props
}
function releaseLaugh(a){
 if(!a.laugh)return;
 a.laugh.root.removeFromParent();
 const original=collections.get(4).laughCore.prefab.children;
 a.parts.laughCore.children.forEach((k,i)=>k.geometry=original[i].geometry);
 a.parts.laughCore.visible=false;
 laughPool.push(a.laugh);a.laugh=null
}
function prepareLaugh(){
 if(laughPool.length||[...taps.keys()].some(a=>a.laugh))return;
 const prop=newLaugh();laughPool.push(prop);
 // The first droplets appear late in the laugh. Compile their glass
 // shader together with the mouth, before it can interrupt the motion.
 gpu.compileAsync?.(prop.root,portraitCam,showroom).catch(()=>{})
}
function buildLaugh(m){
 const root=new T.Group(),grin=laughingMouth(root,m.laughCore),arms=[openArm(root,-1),openArm(root,1)];
 const spray=[],glass=new T.MeshPhysicalMaterial({color:0x8adbff,clearcoat:1,roughness:.18,opacity:.8,transparent:true,depthWrite:false});
 const sphere=new T.SphereGeometry(1,12,9),white=new T.MeshBasicMaterial({color:0xffffff});
 for(let j=0;j<4;j++){
  const bead=new T.Mesh(sphere,glass),spark=new T.Mesh(sphere,white);
  spark.position.set(-.22,.34,.79);spark.scale.set(.26,.29,.26);bead.add(spark);root.add(bead);spray.push(bead)
 }
 // Project a soft contact shadow onto the moving belly under each palm.
 const pads=m.laughCore.children.map(({geometry:g})=>{
  const p=g.getAttribute('position'),c=g.getAttribute('color'),base=c.array.slice(),front=[];
  for(let i=0;i<p.count;i++){
   const y=p.getY(i)+m.laughCore.position.y;
   if(y>.624&&y<1.5&&p.getZ(i)>.24)front.push([i*3,p.getX(i),y,p.getZ(i)])
  }
  return (left,right,amount)=>{
   for(const [k,x,y,z] of front){
    const shadow=(pos)=>Math.exp(-(((x-pos.x)/.178)**2+((y-pos.y+.036)/.119)**2+((z-pos.z)/.14)**2));
    const contact=amount*Math.min(1,shadow(left)+shadow(right));
    c.array[k]=base[k]*(1-.29*contact);
    c.array[k+1]=base[k+1]*(1-.39*contact);
    c.array[k+2]=base[k+2]*(1-.44*contact)
   }
   c.needsUpdate=true
  }
 });
 return {root,arms,grin,spray,pads}
}
function laughPose(a,act){
 const {parts:m,chest,hips,hold}=a;
 for(const key of ['laughCore','laughEyes','laughPalm-1','laughPalm1'])m[key].visible=!!act;
 if(!act){
  m.draw.position.set(-.453,1.341,.545);m.draw.rotation.set(.045,0,-1.982);m.draw.scale.setScalar(1);
  if(a.laugh)releaseLaugh(a);
  return
 }
 const stage=act.age-.23,weight=act.weight??1;
 const fold=(beat(stage,-.215,.455)-beat(stage,4.123,4.75))*weight;
 const sheath=(beat(stage,-.219,.145)-beat(stage,4.432,4.753))*Math.min(1,weight*1.63);
 const vanish=(beat(stage,.035,.399)-beat(stage,4.161,4.55))*beat(weight,.203,.855);
 m.draw.visible=vanish<.992;m.body.visible=m.gunBody.visible=m.seams.visible=hold.visible=false;
 m.draw.position.set(-.453+.302*sheath+.166*vanish,1.341-.148*sheath-.125*vanish,.545+.088*sheath);
 m.draw.rotation.set(.045,.17*vanish,-1.982-.042*sheath-.419*vanish);
 m.draw.scale.setScalar(1-vanish);
 const slide=.714*(1-sheath);
 m.saya.position.set(.088*slide*slide,slide,0);m.saya.rotation.z=-.175*slide;
 m.happy.visible=m.face.visible=m.tear.visible=false;
 const {grin,arms,spray,pads}=a.laugh||attachLaugh(a);
 const pulseAt=delay=>Math.min(1,giggleTimes.reduce((sum,at,j)=>sum+bellCurve(stage-delay,at,j<7?.066:j===12?.188:.087),0));
 const sound=pulseAt(-.025),recoil=pulseAt(.048),big=beat(stage,1.89,2.13)-beat(stage,3.665,4.161);
 const laugh=weight*(beat(stage,-.128,.282)-beat(stage,3.885,4.63));
 const inhale=weight*bellCurve(stage,1.989,.13),roll=weight*bellCurve(stage,2.656,.314),finish=weight*bellCurve(stage,3.775,.228);
 const drive=fold*(.61+.39*big);
 const impact=drive*recoil;
 const tilt=drive*(.169+.13*recoil+.107*roll-.565*bellCurve(stage,2.147,.279)-.42*bellCurve(stage,3.305,.277)+.066*finish)-.137*inhale;
 const twist=drive*(.126*Math.sin(5.25*stage)+.039*Math.sin(11.2*stage));
 const squeeze=drive*(.02+.049*recoil+.018*roll)-.032*inhale;
 hips.position.y=0;
 chest.scale.set(1+.596*squeeze,1-squeeze,1+.702*squeeze);
 chest.rotation.set(tilt,.344*fold+.116*twist,twist,'YXZ');
 const pivot=V(0,.956,.096);
 chest.position.copy(pivot).sub(pivot.clone().multiply(chest.scale).applyQuaternion(chest.quaternion));
 chest.position.y+=.008*Math.sin(2.6*act.age)-.049*impact-.025*roll+.026*inhale;
 chest.position.z-=.083*fold;
 for(const s of [-1,1]){
  const palm=m['laughPalm'+s],idx=Number(s>0);
  const lift=drive*(.019*Math.sin(9.55*stage+1.11*s)+.018*recoil);
  const source=s<0?V(-.599+.398*sheath,1.399-.167*sheath,.528+.078*sheath):V(.325-.348*sheath,1.008+.113*sheath,.578+.024*sheath);
  source.lerp(V(s*(.091+.007*s+.014*Math.sin(6.48*stage)),1.052-.089*s+lift,.509-.009*recoil+.024*s),fold);
  palm.position.copy(source);palm.rotation.set(-.16*s*fold,.222*s*fold,-.37*(1-fold)+(.011+.089*impact)*s);
  const k=.764+.307*fold;palm.scale.setScalar(k);
  arms[idx](fold,palm.position,impact);
  m['leg'+s].rotation.z=s*(.037+.028*impact);
  m['leg'+s].scale.y=1-.054*impact
 }
 for(const shade of pads)shade(m['laughPalm-1'].position,m.laughPalm1.position,fold);
 const open=laugh*(.154+.216*big+(.421+.202*big)*sound+.193*finish);
 grin(open,laugh);
 for(const [i,drop] of spray.entries()){
  const j=i>>1,s=i%2?-1:1,u=(stage-2.106-.604*j-.08*i)/.69;
  drop.visible=u>0&&u<1;
  if(!drop.visible)continue;
  const r=(.018-.004*j)*Math.sin(pi*u)**.43*weight;
  drop.position.set(s*(.173+.211*u),1.882+.144*Math.sin(pi*u)-.212*u*u,.234+.122*u);
  drop.scale.set(r,r*1.65,r);drop.rotation.z=s*(-1.031-1.38*u)
 }
}
