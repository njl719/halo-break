// Rainfall uses a curved, faceted blade with a reflective ridge and wave edge.
// All parts have a common local Y axis and a pivot at the guard.
const rainSet={name:'听雨',code:'RAIN',type:'长刀',tint:'#fff2bb'};
let rainKit,katana,katanaGrip,sayaInHand;
function buildKatana(){
 const core=new T.Group(),scabbard=new T.Group(),cord=new T.Group();
 const dull=0x30201d,blackSilk=0x211b20,gilt=0xe5b854,shine=0xffe899,brown=0x7b4f25;
 function band(g,y,r,h,c,n=20){
  const item=cyl(g,c,0,y,0,r,h,'y',n);item.scale.z=.73;return item
 }
 function ring(g,y,r,w,c){
  const h=mesh(g,new T.TorusGeometry(r,w,7,32),c,0,y,0);h.rotation.x=pi/2;return h
 }
 // Per-section ridges produce highlights that follow the curvature.
 function strip(rows,colors,parent){
  for(let k=0;k<colors.length;k++){
   const xyz=[];
   for(let i=1;i<rows.length;i++){
    let u=rows[i-1],v=rows[i],j=(k+1)%colors.length;
    for(let t of [u[k],v[k],u[j],v[k],v[j],u[j]])xyz.push(...t)
   }
   const geometry=new T.BufferGeometry();
   geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geometry.computeVertexNormals();
   mesh(parent,geometry,colors[k],0,0,0)
  }
 }
 const blade=[],sheath=[],grain=[];
 for(let j=0;j<=48;j++){
  const t=j/48,offset=.088*t*t,tail=1-clamp((t-.905)/.095)**1.7;
  const w=(.025-.005*t)*tail,back=offset+.023-.004*t,edge=back-w*2;
  const y=.017+.998*t,mid=back-1.17*w,depth=.009*tail;
  const hamon=edge+w*(.37+.079*Math.sin(t*53)+.044*Math.sin(t*111));
  blade.push([[back,y,depth*.55],[back-w*.22,y,depth],[mid,y,depth],[hamon,y,depth*.47],[edge+w*.042,y,depth*.098],[edge,y,0],[edge+w*.042,y,-depth*.098],[hamon,y,-depth*.47],[mid,y,-depth],[back-w*.22,y,-depth],[back,y,-depth*.55]]);
  let sy=t*1.028;
  sheath.push(Array.from({length:16},(_,i)=>{
   let a=i*pi/8;
   return [offset+Math.cos(a)*(.038-.01*t),sy,Math.sin(a)*(.026-.005*t)]
  }))
 }
 strip(blade,[0xd5deed,0x879eb8,0xe3ecfb,0xc5d8ea,0xfffaff,0xfffaff,0xc5d8ea,0xe3ecfb,0x879eb8,0xd5deed,0x34465a],core);
 strip(sheath,Array.from({length:16},(_,j)=>j===4||j===11?0x432920:0x251918),scabbard);
 band(core,-.17,.035,.312,blackSilk);
 for(let i=0;i<9;i++){
  const y=-.043-i*.031;
  for(let s of [-1,1]){
   const gem=box(core,i===3||i===6?gilt:0xf1e5c7,0,y,s*.0254,.015,.015,.004);
   gem.rotation.z=pi/4;
   box(core,i%2?0x3b2c29:0x2d2628,s*.017,y,s*.021,.021,.039,.006).rotation.z=s*.47
  }
 }
 band(core,-.331,.038,.032,gilt);band(core,-.312,.038,.006,shine);
 band(core,-.332,.039,.011,brown);
 for(let side of [-1,1]){
  cyl(core,gilt,0,-.333,side*.028,.011,.005,'z',8);
  box(core,shine,0,-.333,side*.031,.009,.009,.003).rotation.z=pi*.25
 }
 cyl(core,brown,0,0,0,.086,.014,'y',32);
 for(let s of [-1,1]){
  ring(core,.008*s,.077,.0065,gilt);
  ring(core,.009*s,.045,.0038,gilt);
  for(let i=0;i<10;i++){
   const a=i*pi*.2;
   const flower=box(core,i%2?ink:shine,Math.sin(a)*.061,s*.009,Math.cos(a)*.061,.013,.004,.013);
   flower.rotation.y=a+pi*.25
  }
 }
 band(core,-.019,.042,.017,gilt);band(core,.031,.033,.04,gilt,8);band(core,.054,.03,.007,shine);
 band(scabbard,.008,.061,.017,gilt);band(scabbard,.019,.046,.014,shine);
 for(let y of [.062,.202,.215,.239,.942,1.021]){
  const item=band(scabbard,y,y>.9?.031:.04,y>1?.032:.012,y===.215?dull:gilt);
  item.position.x=.088*y*y;item.rotation.z=-.155*y
 }
 band(scabbard,1.038,.025,.008,brown).position.x=.093;
 const loop=mesh(scabbard,new T.TorusGeometry(.018,.005,6,12),gilt,.034,.158,.009);
 loop.rotation.z=-.25;
 for(let i of [-1,1]){
  beam(cord,V(i*.005,0,0),V(i*.013,-.275,0),.0036,brown,.003);
  cyl(cord,gilt,i*.013,-.275,0,.011,.014);
  mesh(cord,new T.CylinderGeometry(.007,.016,.102,9),brown,i*.013,-.333,0);
  for(let k of [-1,0,1])box(cord,i>0?gilt:0xd1a04b,i*.013+k*.007,-.333,.01,.002,.095,.003).rotation.z=.057*k
 }
 for(const part of [core,scabbard,cord]){
  bake(part);for(const m of part.children)m.material=lacquer
 }
 cord.position.set(.047,.145,.01);scabbard.add(cord);
 return {core,scabbard}
}
function installRain(){
 rainKit=buildKatana();
 katana=group(hand);katana.add(rainKit.core);katana.visible=false;
 katanaGrip=bladeFist.clone();katanaGrip.position.y=-.12;katana.add(katanaGrip);
 sayaInHand=group(katana);sayaInHand.add(rainKit.scabbard);
 installHands();sayaInHand.visible=false;
 const spec=gunspec[5],tip=new T.Object3D();katana.add(tip);tip.position.y=.95;
 guns.push({...rainSet,cap:1,left:1,rate:spec.interval/1000,power:spec.power,scatter:0,reload:1,fov:76,kick:0,reach:spec.reach,
  desc:'长刀',model:katana,grip:katanaGrip,muzzle:tip,cd:0});
 const slotBtn=document.createElement('button');
 slotBtn.className='slot rainSlot';slotBtn.id='rainDock';slotBtn.setAttribute('aria-label','听雨 长刀');
 slotBtn.innerHTML='<canvas id="gun5" width="336" height="128"></canvas><b>06</b><span>听雨</span><small>长刀</small>';
 slotBtn.onclick=()=>chooseGun(5,true);$('slots').append(slotBtn)
}
function poseRain(){
 const p=1-inspect/1.55;
 const f=inspect?Math.sin(pi*p)**.72:0;
 const jump=swap/.235,bend=swingTime>0?Math.sin(pi*(1-swingTime/.418)**.73)**2:0;
 const snick=inspect?clamp(Math.sin(pi*clamp((p-.05)/.82))**2):0;
 const wave=swayAmount*Math.sin(bob)*.014;
 katana.position.set(.247+.206*f+.021*lean+wave-.374*bend+.015*swingX,
  -.158+.034*f-.145*bend-.263*jump-.055*sprint-fall+.009*Math.cos(bob*2)*swayAmount,
  -.658-.293*f-.046*bend+.015*Math.sin(age*2.7));
 katana.rotation.set(-1.11+.87*f+.25*bend-.12*sprint,
  .092+.04*Math.sin(age*1.35)+.11*f+.44*bend,
  .043+1.42*f+1.42*bend-.74*jump+.046*swingX,'YXZ');
 katanaGrip.rotation.set(.16,-.43,-f*.27);
 const slide=1.78-1.263*snick;
 sayaInHand.visible=inspect>0&&p>.138&&p<.785;
 sayaInHand.position.set(.088*slide*slide,slide,0);sayaInHand.rotation.z=-.175*slide;
 sheathGrip();
 solveGrip(suit===4?goldHand:katanaGrip,bend,f);
 rainKit.scabbard.children.at(-1).rotation.z=-1.4+.117*Math.sin(age*6);
 scoped=false;katana.visible=true
}
function remoteRain(){
 const k=rainKit.core.clone();k.position.set(.012,.034,-.182);
 k.rotation.set(.51,-.23,.63);k.scale.setScalar(.91);
 return k
}

// Keep both wrists attached to the props while the sheath changes hands.
let goldHand,goldBlade,sayaHands=[],leftSleeves=[];
function mittInView(pip){
 const glove=new T.Group(),leather=pip?0x774220:0x1d2b41,pads=pip?0x834621:0x354962;
 softBall(glove,leather,.039,.001,-.007,.065,.079,.061);
 for(let k=0;k<4;k++){
  const y=.049-.032*k;
  softBall(glove,pads,-.014,y,.008,.035,.019,.048);
  softBall(glove,leather,.003,y,.038,.04,.018,.019).rotation.z=-.108
 }
 softBall(glove,pads,.051,.025,.036,.034,.06,.037).rotation.z=-.476;
 softBall(glove,leather,.017,.056,.049,.049,.023,.023).rotation.z=.25;
 finishSoft(glove,true);return glove
}
function forearm(pip){
 const geo=new T.CylinderGeometry(.058,.106,1,32,14),attr=geo.attributes.position,rgb=[];
 for(let i=0;i<attr.count;i++){
  const t=.5-attr.getY(i);
  if(pip){
   const bulge=1+.122*Math.sin(pi*clamp(t*1.55))-.063*Math.sin(pi*clamp((t-.53)*2.3));
   attr.setX(i,attr.getX(i)*bulge);attr.setZ(i,attr.getZ(i)*bulge)
  }
  const col=pip?new T.Color(0x804520).lerp(new T.Color(honey),T.MathUtils.smoothstep(t,-.03,.46)):new T.Color(t<.16?0x20304e:t<.24?0x47cdc9:t<.35?0x254260:0x99afc4);
  col.toArray(rgb,rgb.length)
 }
 geo.computeVertexNormals();
 // Both seam vertices have the same location but distinct UVs.
 const n=geo.attributes.normal;
 for(let row=0;row<=14;row++){
  const a=33*row,b=a+32;
  const mid=V().fromBufferAttribute(n,a).add(V().fromBufferAttribute(n,b)).normalize();
  n.setXYZ(a,mid.x,mid.y,mid.z);n.setXYZ(b,mid.x,mid.y,mid.z)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 return new T.Mesh(geo,pip?downMat:ceramic)
}
function installHands(){
 goldHand=mittInView(true);
 const sleeve=forearm(true);sleeve.name='wrist';
 goldHand.add(sleeve);
 goldBlade=goldHand.clone();bladeRoot.add(goldBlade);goldBlade.visible=false;
 katana.add(goldHand);goldHand.position.y=-.12;
 for(const pip of [false,true]){
  const left=mittInView(pip);left.position.y=.119;left.scale.x=-1;sayaInHand.add(left);
  left.rotation.y=-.31;sayaHands.push(left);
  const arm=forearm(pip);arm.visible=false;hand.add(arm);leftSleeves.push(arm)
 }
}
function sheathGrip(){
 const pip=+(suit===4);
 katanaGrip.visible=!pip;goldHand.visible=!!pip;
 goldHand.rotation.set(.11,-.33,-.32);
 for(let i=0;i<2;i++){
  const palm=sayaHands[i],lower=leftSleeves[i];palm.visible=i===pip;
  lower.visible=palm.visible&&sayaInHand.visible;
  if(!lower.visible)continue;
  const wrist=palm.localToWorld(V(.052,.007,-.008)),elbow=V(-.56,-.59,-.128);
  lower.position.copy(wrist).lerp(elbow,.5);
  const delta=wrist.sub(elbow);
  lower.scale.y=delta.length();lower.quaternion.setFromUnitVectors(V(0,1,0),delta.normalize())
 }
}

// A world-space elbow keeps the forearm below the reticle as the blade rolls.
function solveGrip(mitt,swing,inspectPhase){
 const pip=suit===4,arm=mitt.getObjectByName('wrist');
 const elbow=mitt.worldToLocal(V(.515-.164*swing+.115*inspectPhase,-.584-.08*inspectPhase,-.153-.137*swing));
 const start=pip?V(.061,-.014,-.009):V(.067,-.029,-.014);
 arm.position.copy(start);
 if(pip)arm.position.lerp(elbow,.5);
 const toward=start.sub(elbow);
 arm.scale.y=toward.length()/(pip?1:.477);
 arm.quaternion.setFromUnitVectors(V(0,1,0),toward.normalize())
}
