// Vertex tints include a subtle directional occlusion term from the editable
// Blender mesh. Browsers decode one indexed geometry per pivot and finish.
const collections=new Map(),finishes=new Map();
function paintFor(key){
 if(finishes.has(key))return finishes.get(key);
 const coat=['tear','gloss','lacquer'].includes(key);
 const params={vertexColors:true,roughness:({skin:.59,denim:.84,gloss:.235,tear:.12,metal:.27,coat:.4,lacquer:.249,fur:.725})[key]??.64,
  color:key==='metal'?0xfffdf8:key==='tear'?0xfff7ee:0xe6e3e4,metalness:key==='metal'?.57:coat?.12:.025};
 const material=key==='glow'?new T.MeshBasicMaterial({vertexColors:true}):coat?new T.MeshPhysicalMaterial({...params,clearcoat:.82,clearcoatRoughness:.103}):new T.MeshStandardMaterial(params);
 if(key==='tear'){material.transparent=true;material.opacity=.57;material.depthWrite=false}
 if(key!=='glow'){
  material.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   float grazing=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
   float warmKey=clamp(dot(normal,normalize(vec3(-.4,.75,.55))),0.,1.);
   outgoingLight+=vec3(.12,.125,.16)*grazing*(.25+.81*max(0.,normal.y));
   outgoingLight+=diffuseColor.rgb*vec3(.19,.13,.089)*max(0.,-normal.y);
   outgoingLight=mix(outgoingLight,min(vec3(1.),outgoingLight/(1.+.165*outgoingLight)),.54);
   #include <opaque_fragment>`)
  }
 }
 finishes.set(key,material);return material
}
import {castReader,unpackMember} from '../client/geometry.mjs';

function loadProgress(fraction,partial=false){
 if(!$('reloadPage').hidden)return;
 const label=$('progress');
 const done=collections.size;
 const percent=Math.floor(clamp(fraction)*100);
 const update=(partial?'正在补齐角色':'正在装配角色')+'　'+done+' / '+looks.length+'　'+percent+'%';
 if(label.textContent!==update)label.textContent=update;
 label.classList.add('measured');
 label.style.setProperty('--loaded',String(Math.max(.01,fraction)))
}
async function loadCast(){
 const request=new AbortController();
 let alarm,progress=0;
 const watch=()=>{clearTimeout(alarm);alarm=setTimeout(()=>request.abort(),32000)};
 try{
  watch();
  const response=await fetch('/crew/cast.bin?v=6.2',{signal:request.signal});
  if(!response.ok)throw Error('Cast download failed');
  const read=castReader(looks,gunzipSync,installCharacter);
  if(!response.body?.getReader){
   read(new Uint8Array(await response.arrayBuffer()),true);return
  }
  const stream=response.body.getReader();
  let length=0,buffer=new Uint8Array(65536);
  while(true){
   const {done,value}=await stream.read();
   if(done)break;
   watch();
   const next=length+value.byteLength;
   if(next>12*1024*1024)throw Error('Oversized cast');
   if(next>buffer.length){
    const larger=new Uint8Array(Math.max(next,buffer.length*2));
    larger.set(buffer);buffer=larger
   }
   buffer.set(value,length);length=next;
   progress=read(buffer.subarray(0,length));loadProgress(progress)
  }
  read(buffer.subarray(0,length),true);
  return
 }catch{
  // Keep the completed models even when an interrupted download has to
  // resume from individual, independently compressed meshes.
  request.abort()
 }finally{clearTimeout(alarm)}
 const missing=looks.filter(id=>!collections.has(id));
 if(!missing.length)return;
 const base=Math.min(progress,.97);
 let recovered=0;
 loadProgress(base,true);
 await Promise.all(missing.map(async id=>{
  for(let attempt=0;attempt<3;attempt++){
   const retry=new AbortController(),timer=setTimeout(()=>retry.abort(),26000);
   try{
    const response=await fetch('/crew/'+suits[id].file+'.orb?v=4.0',{signal:retry.signal});
    if(!response.ok)throw Error('Missing character');
    installCharacter(id,unpackMember(new Uint8Array(await response.arrayBuffer()),gunzipSync));
    loadProgress(base+(1-base)*(++recovered/missing.length),true);
    return
   }catch(error){
    if(attempt>=2)throw error
   }finally{clearTimeout(timer)}
   await new Promise(resolve=>setTimeout(resolve,310*(1+attempt)))
  }
 }))
}
function installCharacter(id,bytes){
 const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 let at=4+data.getUint32(0,true);
 const parts=JSON.parse(new TextDecoder().decode(bytes.subarray(4,at)));
 const design={};
 for(const [joint,point,batches] of parts){
  const origin=V(...point),prefab=new T.Group();prefab.name=joint;
  for(const [key,n,k] of batches){
   const xyz=new Float32Array(n*3),rgb=vertexTints(n*3),normals=new Int8Array(n*3),indices=new Uint16Array(k);
   const color=new T.Color();
   for(let i=0;i<n;i++,at+=12){
    for(let j=0;j<3;j++){
     xyz[3*i+j]=data.getInt16(at+2*j,true)/12500;
     normals[3*i+j]=data.getInt8(at+6+j)
    }
    color.setRGB(data.getUint8(at+9)/255,data.getUint8(at+10)/255,data.getUint8(at+11)/255,T.SRGBColorSpace);storeTint(color,rgb,3*i)
   }
   for(let i=0;i<k;i++,at+=2)indices[i]=data.getUint16(at,true);
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.BufferAttribute(xyz,3));g.setAttribute('normal',new T.BufferAttribute(normals,3,true));
   g.setAttribute('color',new T.BufferAttribute(rgb,3,compactGraphics));g.setIndex(new T.BufferAttribute(indices,1));
   const piece=new T.Mesh(g,paintFor(key));prefab.add(piece)
  }
  design[joint]={origin,prefab}
 }
 if(at!==data.byteLength)throw Error('sculpt size');
 collections.set(id,design)
}
const upperBand=new T.TorusGeometry(.318,.018,6,32);
function edition(index,parent,show){
 const root=group(parent),hips=group(root),chest=group(hips),set=collections.get(index),parts={};
 function mount(key,target,base){
  if(!set[key])return;
  const {origin,prefab}=set[key],node=prefab.clone();
  node.position.copy(origin).sub(base?set[base].origin:V());target.add(node);
  parts[key]=node;return node
 }
 const bear=index===9?group(hips):null;
 if(bear)parts.bearRoot=bear;
 for(let k of Object.keys(set)){
  if(k.startsWith('laugh')){
   if(show)mount(k,chest).visible=false;
   continue
  }
  if(k.startsWith('bear')){
   if(/^bear(Paw|Smile|Eyes)/.test(k))continue;
   mount(k,bear);continue
  }
  if(k.startsWith('leg')||k.startsWith('boot')||k.startsWith('wheel')||k.startsWith('calf')||k.startsWith('drum')||['pedals','bicycle','foot-1','foot1'].includes(k)){
   const joint=k.startsWith('boot')?'leg'+k.slice(4):null;
   if(joint&&!parts[joint])continue;
   mount(k,joint?parts[joint]:hips,joint)
  }else if(!['face','eyes','happy','smile','tear','ribbon','trim','tuft','closed','happyEyes','fringe'].includes(k))mount(k,chest)
 }
 if(bear){
  // Retract the straps before dismounting, anchored at the hands.
  parts.pose.attach(parts.reins);
  for(const s of [-1,1])parts['stirrup'+s].attach(parts['tack'+s]);
  for(const k of Object.keys(set).filter(k=>k.startsWith('bearPaw'))){
   const leg=k.replace('Paw','Leg');mount(k,parts[leg],leg)
  }
  for(const key of ['bearSmile','bearEyes'])mount(key,parts.bearHead,'bearHead')
 }
 for(let s of [-1,1])if(set['boot'+s]&&!parts['boot'+s])mount('boot'+s,parts['leg'+s],'leg'+s);
 for(let key of ['face','eyes','happy','smile','tear','ribbon','trim','tuft','closed','happyEyes','fringe']){
  mount(key,parts.head||chest,parts.head?'head':null)
 }
 const weapons=[],hold=group(chest);
 // Portraits carry their own props. Only the lobby knife fighter can
 // switch to a firearm while posing on a presentation stage.
 if(!show||(parent===showroom&&index===4)){
 for(let i=0;i<4;i++){
  const copy=replica(i);copy.scale.setScalar(index===6?.69:.777);copy.rotation.y=pi;copy.position.set(-.114,.106,.278);
  hold.add(copy);weapons.push(copy)
 }
 const blade=heldBlade();blade.position.set(-.143,.031,.003);hold.add(blade);weapons.push(blade);
 const sword=remoteRain();sword.position.set(-.144,.034,.025);hold.add(sword);weapons.push(sword)
 }
 if(index===4){
  const draw=group(chest,-.453,1.341,.545);draw.rotation.z=-1.982;draw.rotation.x=.045;
  parts.draw=draw;
  draw.add(rainKit.core.clone());parts.saya=rainKit.scabbard.clone();draw.add(parts.saya)
 }
 const ring=new T.Mesh(ringGeo,teamMats[0]),shadow=new T.Mesh(diskGeo,underPilot),status=new T.Mesh(upperBand,teamMats[0]);
 chest.add(status);status.position.set(0,index===4?1.51:1.109,0);status.rotation.x=pi/2;status.visible=!show;
 for(let m of [ring,shadow]){m.rotation.x=-pi/2;root.add(m);m.visible=!show}
 ring.position.y=.011;shadow.position.y=.008;
 return {index,show,root,hips,chest,parts,weapons,hold,ring,shadow,status,step:0,pop:0,flinch:0,mood:0}
}
function animateEdition(a,p,dt,t,act){
 const [x,y,z,r,up,g,low,zoom,load,,,,,hop,dash]=p;
 const {index,show,parts:m,chest,hips,weapons,hold}=a;
 const q=strideState(a,p,dt),pace=q.pace,smile=!!a.mood,celebrate=smile&&show;
 const perform=show&&!!act;
 const effort=show&&!a.preview&&!perform?Number(celebrate):0;
 a.celebration=dampTo(a.celebration??effort,effort,17,dt);
 a.smiling=dampTo(a.smiling??Number(smile),Number(smile),19,dt);
 a.step=q.step;
 a.pop*=Math.exp(-dt*10);a.flinch*=Math.exp(-dt*12);
 const stride=Math.sin(a.step)*pace,breath=.009*Math.sin(t*2.66);
 if(show){
  hips.position.setScalar(0);hips.rotation.set(0,0,0);
  chest.rotation.set(0,0,0,'XYZ');chest.position.setScalar(0);chest.scale.setScalar(1);
  if(m.ribbon)m.ribbon.rotation.z=0
 }
 const bounce=.063*a.celebration*Math.sin(t*4.2)**2;
 const pip=index===4,cycle=index>=8,duck=.545*low;
 hips.position.y=-duck+bounce;chest.position.y=breath+.025*Math.abs(stride);
 chest.rotation.z=(cycle?-.023:-.04)*stride+.01*Math.sin(t*2.01)+a.smiling*.08*Math.sin(t*5);
 chest.rotation.x=.035*zoom+.042*dash-.07*a.flinch;
 if(m.head){
  m.head.rotation.y=show?.251+.066*Math.sin(t*1.63):.01;
  m.head.rotation.x=-.41*up+.025*Math.sin(t*1.65);
  m.head.rotation.z=.104*a.celebration*Math.sin(t*3.6)+.018*(1-a.celebration)*Math.sin(t*1.82)
 }
 if(m.face)m.face.visible=!smile;
 if(m.tear){m.tear.visible=!smile;m.tear.scale.y=1+.013*Math.sin(t*2.48)}
 if(m.happy)m.happy.visible=smile;
 if(m.smile)m.smile.visible=smile;
 if(m.eyes)m.eyes.visible=!smile;
 if(!cycle){
  if(!show||a.preview)walkLegs(a,q,low);
  else{
   resetAnkles(a);
   for(const s of [-1,1]){
    const leg=m['leg'+s],boot=m['boot'+s];
    leg.rotation.set(0,0,s*(pip?.037:.072));
    if(boot)boot.rotation.x=0;
    else leg.scale.y=1
   }
  }
 }
 weapons.forEach((w,i)=>w.visible=i===g);
 if(g===4&&weapons.length)weapons[4].children.forEach((w,i)=>w.visible=i===(show?bladeId:a.blade||0));
 hold.visible=true;hold.position.set(-.012,1.258,.467);
 hold.rotation.set(-up*.71-.45*Math.sin(load*pi)-a.pop*.2-.044,0,.012);
 if(pip){
  chest.position.x=0;
  const posing=g===5||celebrate||!weapons.length;
  if(m.seams)m.seams.visible=posing;
  m.body.visible=posing;m.draw.visible=posing;m.gunBody.visible=hold.visible=!posing;
  const slide=.714+.009*Math.sin(t*1.94);
  m.saya.position.set(.088*slide*slide,slide,0);
  m.saya.rotation.z=-.175*slide+.029*low;
  m.saya.children.at(-1).rotation.z=1.98+.14*Math.sin(t*3.3)+.35*stride-.299*low;
  m.saya.children.at(-1).scale.y=1-.34*low;
  if(posing){
   const slash=1-Math.pow(a.pop,.56);
   const side=p[10]%2?1:-1;
   chest.rotation.y=side*.56*Math.sin(2*pi*slash)*Math.sin(pi*slash);
   chest.rotation.z+=.196*Math.sin(pi*slash)
  }
  else chest.rotation.y=0
 }else if(index===9)rideBear(a,p,dt,t,act);
 else animateGuests(a,p,dt,t,smile);
 if(!show||a.preview){
  const weight=directional.steady?.47:1;
  const bank=q.side*q.pace*weight;
  chest.rotation.z-=.042*bank+.038*q.turn*weight;
  chest.rotation.x+=.042*pace*q.forward+.054*q.land-.043*q.air;
  chest.position.y-=q.land*(cycle?.043:.016);
  if(m.head){
   m.head.rotation.y+=.154*q.turn+.073*bank;
   m.head.rotation.x-=.021*pace*q.forward+.036*q.land
  }
  if(pip){
   chest.position.y+=.083*low;
   if(m.draw.visible){chest.rotation.z+=.282*low;chest.position.x+=.289*low}
  }
  if(m.tail)m.tail.rotation.y-=.42*q.turn+.27*bank;
  if(m.ribbon)m.ribbon.rotation.y-=.3*q.turn+.35*bank;
  if(m.scarf)m.scarf.rotation.y-=.27*q.turn+.31*bank;
  if(m.cape)m.cape.rotation.z+=.114*q.turn+.16*bank;
  if(!show&&hold.visible){
   const aim=zoom*(1-load),raise=Math.sin(pi*load),draw=q.equip;
   const motion=1-.82*aim;
   const cut=g>=4?Math.sin(pi*(1-Math.pow(a.pop,.54))):0;
   const handSide=p[10]%2?1:-1;
   hold.rotation.x+=.38*draw+.09*q.air+.134*dash-.23*cut;
   hold.rotation.z+=.211*draw-.245*raise-.047*stride*motion+handSide*.364*cut;
   hold.rotation.y=handSide*.89*cut-.093*raise;
   hold.position.y+=.092*aim-.131*draw-.036*dash-.021*pace*motion;
   hold.position.z+=.157*cut-.051*a.pop-.024*draw;
   if(m.armsReady){
    m.armsReady.rotation.x=.87*hold.rotation.x-.156*aim;
    m.armsReady.rotation.z=hold.rotation.z*.65;
    m.armsReady.rotation.y=hold.rotation.y*.51
   }
  }
  if(a.preview)hips.position.y+=q.lift
 }
 if(!show){
  const feet=Math.max(1,feetOf(p));
  const support=supportAt(x,z,feet+.075,.30,currentMap);
  a.root.position.set(x,Math.max(feet,support),z);a.root.rotation.y=r+pi;
  a.ring.position.y=support+.028-a.root.position.y;a.shadow.position.y=support+.014-a.root.position.y
 }
}

function animateGuests(a,p,dt,t,smile){
 const {parts:m,show,hold,step}=a;
 const carry=!show&&a.index!==8;
 if(m.pose)m.pose.visible=!carry;
 if(m.armsReady){
  m.armsReady.visible=carry;
  m.armsReady.rotation.x=hold.rotation.x*.89
 }
 hold.visible=!show;
 if(m.tail){
  m.tail.rotation.y=.49*Math.cos(t*2.7);
  m.tail.rotation.z=.157*Math.cos(t*3.89)-.091*p[9]
 }
 if(m.ribbon){m.ribbon.rotation.y=.155*Math.sin(3.2*t);m.ribbon.rotation.x=.139*Math.sin(3.8*t)+p[9]*.41}
 if(m.pose)m.pose.rotation.z=.023*Math.sin(t*2.487)+a.smiling*.124*Math.sin(t*6.4)+(a.index===5?.682*p[6]:0);
 if(a.index===8)ride(a,p,dt,t)
}

// The crank drives both ankles. A planar two-bone solve keeps the knees forward.
function ride(a,p,dt,t){
 const {parts:m,chest,hips,hold,show,travel}=a,pace=travel.pace,duck=p[6];
 a.pedal=travel.pedal;
 a.roll=travel.wheel;
 hips.position.y+=.545*duck;
 if(!show||a.preview)hips.rotation.x=-.104*travel.air+.035*travel.land;
 chest.position.y-=.279*duck;
 chest.rotation.x+=.19*duck;
 chest.rotation.z*=.38;
 m.head.rotation.x+=.094-.16*duck;
 m.head.position.y=1.689-.182*duck;
 m.scarf.rotation.x=.079*Math.sin(t*6.1)+.105*pace;
 m.scarf.rotation.y=.116*Math.sin(t*3.77);
 m.pose.rotation.x=-.41*duck;
 m.pedals.rotation.x=a.pedal;
 hold.position.set(-.142,1.09,.446);
 hold.scale.setScalar(.81);
 for(const s of [-1,1]){
  const foot=m['foot'+s],thigh=m['drum'+s],shin=m['calf'+s];
  m['wheel'+s].rotation.x=a.roll;
  foot.position.y=.314+s*.126*Math.cos(a.pedal);
  foot.position.z=-.008+s*.126*Math.sin(a.pedal);
  foot.rotation.x=-.089+.098*s*Math.cos(a.pedal);
  thigh.position.y=.899-.144*duck;
  const dy=thigh.position.y-foot.position.y-.066,dz=foot.position.z+.147;
  const dist=Math.hypot(dy,dz),u=.375,v=.398;
  const angle=Math.atan2(-dz,dy)-Math.acos(clamp((dist*dist+u*u-v*v)/(2*u*dist),-1,1));
  thigh.rotation.x=angle;
  shin.position.y=thigh.position.y-u*Math.cos(angle);shin.position.z=-.147-u*Math.sin(angle);
  shin.rotation.x=Math.atan2(shin.position.z-foot.position.z,shin.position.y-foot.position.y-.066)
 }
}
