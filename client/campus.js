// The arcades and library come from the user's glTF. Only local-space
// vertices and material indices are downloaded, on demand, for this district.
let campusLoad;
function campusModels(){
 if(!campusLoad)campusLoad=(async()=>{
  const response=await fetch('/campus.bin?v=10',{signal:AbortSignal.timeout(27000)});
  if(!response.ok)throw Error('Campus load failed');
  const bytes=unpackMember(new Uint8Array(await response.arrayBuffer()),gunzipSync);
  const bin=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  let offset=4+bin.getUint32(0,true);
  const [table,colors]=JSON.parse(new TextDecoder().decode(bytes.subarray(4,offset)));
  const result=new Map();
  const material=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,metalness:.08,roughness:.68,side:T.DoubleSide});
  for(const [name,n,k,size] of table){
   const a=new Float32Array(n*3),rgb=new Float32Array(n*3),index=new Uint16Array(k);
   for(let i=0;i<n;i++){
    for(let j=0;j<3;j++)a[3*i+j]=(bin.getUint16(offset+2*(j*n+i),true)/65535-(j===1?0:.5))*size[j];
    const color=colors[bytes[offset+6*n+i]];
    rgb.set(color,3*i)
   }
   offset+=n*7;
   for(let i=0;i<k;i++)index[i]=bin.getUint16(offset+i*2,true);
   offset+=k*2;
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.BufferAttribute(a,3));
   geo.setAttribute('color',new T.BufferAttribute(rgb,3));
   geo.setIndex(new T.BufferAttribute(index,1));
   geo.computeVertexNormals();
   const item=new T.Mesh(geo,material);item.name=name;
   result.set(name,item)
  }
  if(offset!==bytes.length||result.size!==7)throw Error('Incomplete campus');
  return result
 })().catch(error=>{campusLoad=null;throw error});
 return campusLoad
}
function makeCampus(room,dome){
 const lake=group(room),gardens=group(room),details=group(room),birds=[],trams=[],indicators=[];
 const jade=0x256861,sand=0xf7d79e,teal=0x173f4c,redClay=0xa24536;
 let state=425215;
 const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
 const surface=new T.ShaderMaterial({
  uniforms:{time:{value:0}},
  vertexShader:`varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
  fragmentShader:`varying vec3 p;uniform float time;
    void main(){
      vec3 d=normalize(cameraPosition-p);
      float u=p.x*.72+p.z*.32;
      float wave=sin(p.z*3.7+sin(u*.92+time)*2.+time*1.54)*.023+sin(7.*p.z+2.*sin(p.x*.38+p.z)+time)*.019;
      float crest=pow(abs(sin(p.z*5.+sin(p.x*1.7)+time*1.8)*sin(p.x*.79+p.z*1.9+time)),7.);
      vec3 c=mix(vec3(.053,.46,.49),vec3(.4,.79,.85),pow(1.-max(0.,d.y),4.));
      float shore=smoothstep(0.,4.,min(abs(abs(p.z+12.7)-25.),abs(abs(p.x)-16.)));
      c+=wave+crest*.28*shore;
      c*=.82+.18*shore;
      float dist=length(cameraPosition-p);
      gl_FragColor=vec4(mix(c,vec3(1.,.862,.7),smoothstep(22.,124.,dist)),1.);
    }`
 });
 lake.add(new T.Mesh(new T.PlaneGeometry(430,380).rotateX(-pi/2).translate(0,-.38,MID),surface));
 function willow(x,z,h,kind){
  const g=group(gardens,x,.07,z);
  g.scale.setScalar(h/6);
  const leaves=[[0x255e50,0x539053,0x9fbe57],[0x943c33,0xd97c34,0xffba52],[0x8a3d53,0xe7848a,0xffb5a9]][kind];
  beam(g,V(0,0,0),V(.14,3.73,0),.25,0x664634,.13);
  for(let j=0;j<6;j++){
   const angle=j*2.39,x=Math.cos(angle)*1.47,z=Math.sin(angle)*1.47,y=3.28+random()*.98;
   beam(g,V(.09,1.49+random(),0),V(x,y,z),.115,0x523932,.052);
   const crown=mesh(g,new T.IcosahedronGeometry(1,0),leaves[j%3],x,y,z);
   crown.scale.set(1.55,.92+random()*.71,1.68);crown.rotation.y=angle;
   if(j%2!==0)mesh(g,new T.IcosahedronGeometry(1,0),leaves[1],x*1.46,y-.26,z*1.46).scale.set(1.26,.74,1.02);
   if(kind===0&&j%2===0){
    for(let k=0;k<5;k++)beam(g,V(x*1.35+k*.12,y,z*1.36),V(x*1.41+k*.12,y-1.42-random(),z*1.42),.165,k%2?0x589b57:0x87ad50,.02,4)
   }
  }
  mesh(g,new T.IcosahedronGeometry(1,1),leaves[2],.1,4.92,.12).scale.set(1.67,1.22,1.54)
 }
 for(const s of [-1,1]){
  box(gardens,0x4e6566,0,-.356,MID+s*55,140,1,51);
  box(gardens,0x769755,0,.176,MID+s*55,140,.062,50.45);
  box(gardens,0x425d56,s*47,-.28,MID,28,.96,65);
  box(gardens,0x9ba952,s*47,.21,MID,27.75,.04,65);
  box(gardens,0xffedc3,s*34,.25,MID,1.62,.04,65.15);
  box(gardens,0xffedc3,0,.226,MID+s*30.76,69,.04,1.61);
  for(let i=-4;i<5;i++){
   willow(s*(34.87+random()*3),MID+6.25*i,5.72+random()*5.1,(i+5)%3);
   if(Math.abs(i)>=2)willow(i*6.6,MID+s*31.1,5.6+random()*3,(i+4)%3);
  }
  // Twin canopies frame the bridge but remain outside player collision.
  for(let q of [-18,-6,7,19]){
   const x=s*17.87,z=MID+q;
   cyl(gardens,teal,x,-.13,z,1.57,2.65,'y',10);
   cyl(gardens,sand,x,1.195,z,1.61,.159,'y',10);
   willow(x,z,6.3+random()*2.7,q===7?2:q<0?0:1);
  }
  for(let i=0;i<6;i++){
   const x=s*16.52,z=MID+9*i-22.5;
   const pole=group(details,x,1,z);
   cyl(pole,teal,0,2.32,0,.066,4.68,'y',7);
   cyl(pole,sand,0,4.79,0,.077,.31,'y',8,true);
   box(pole,i%2?redClay:jade,-s*.08,3.36,.53,.074,2.14,.93);
   const flag=group(pole,-s*.13,3.43,.53);flag.rotation.y=-s*pi/2;
   box(flag,sand,0,0,0,.45,.45,.02,true).rotation.z=.785;
   box(flag,teal,0,0,.03,.31,.31,.021).rotation.z=.785;
   for(let k=0;k<2;k++)box(flag,0xffe6b9,0,-.73+k*.116,0,.62,.044,.012)
  }
 }
 // Lake horizon. Offset the tower clusters from the axes of the library
 // and gym, leaving gaps between the wooded hills and campus silhouettes.
 for(let k=0;k<43;k++){
  const a=2*pi*k/43,r=73+random()*26,h=8+random()*12;
  const peak=mesh(gardens,new T.DodecahedronGeometry(1,0),k%3===0?0x447a72:0x609680,Math.sin(a)*r,-3.8,MID+Math.cos(a)*r);
  peak.rotation.y=a+.3;peak.scale.set(13+random()*11,h,17+random()*7)
 }
 for(const a of [.64,2.24,3.87,5.11,5.53]){
  for(let k=-3;k<=3;k++){
   const r=83+random()*13,h=12+random()*19,w=4+random()*5;
   const g=group(gardens,Math.sin(a)*r+Math.cos(a)*k*8,0,MID+Math.cos(a)*r-Math.sin(a)*k*8);
   g.rotation.y=a;
   box(g,0x466f8a,0,h/2,0,w,h,5.82);
   box(g,0xcae7df,0,h,0,w+.26,.61,6);
   for(let side of [-1,1])box(g,0xa4bbbd,side*(w/2-.21),h*.5,-2.82,.47,h,1.36);
   if(k%2===0)box(g,0x688293,-.81,h+.56,0,2.66,1.71,3.28);
   for(let j=3.86;j<h;j+=3.1)box(g,0xa0c4cc,0,j,-2.96,w,.44,.31)
  }
 }
 // A pedestrian bridge frames the far shore and the T1 curve.
 for(const s of [-1,1]){
  const z=MID+s*27.15;
  for(let j=0;j<30;j++){
   const x=(j-14.5)*.93,t=x/14;
   const y=2.15-1.43*t*t;
   const segment=group(gardens,x,y,z);
   segment.rotation.z=Math.atan(-2.86*t/14);
   box(segment,sand,0,0,0,.968,.482,1.82);
   for(const side of [-1,1]){
    box(segment,redClay,0,.98,side*.86,1,.114,.089);
    box(segment,jade,0,.62,side*.86,1,.081,.08);
    if(j%2===0)box(segment,redClay,0,.584,side*.86,.1,1.18,.121)
   }
   if(j%5===0)cyl(gardens,teal,x,(y-1.28)*.5,z,.32,y+1.12,'y',8)
  }
  for(const side of [-1,1]){
   for(let i=0;i<6;i++){
    const x=side*(15.05+i*.833);
    box(gardens,jade,x,.24,z,.86,1.34,2.57);
    const bush=mesh(gardens,new T.DodecahedronGeometry(1,0),[0x317957,0x75a551,0xd9975a][i%3],x,1,z);
    bush.scale.set(1.05,.9+random()*.67,1.25)
   }
  }
 }
 // Shore station, stepped library court and high-contrast campus lettering.
 for(let k=0;k<5;k++)box(gardens,k%2?0xe8cfab:0xf8dfc7,0,.22+k*.128,MID-29.55-k*.38,15.72,.17,.4);
 box(gardens,redClay,0,1.69,MID-30.96,10.84,1.86,.87);
 box(gardens,sand,0,2.65,MID-30.96,11.16,.13,.96);
 label(room,'鹤鸣风光',0,1.71,MID-30.485,7.47,1.065,'#fff2c4');
 for(const z of [-2.91,2.91]){
  box(gardens,teal,-21.53,3.04,MID+z,.12,4.23,.17);
  box(gardens,teal,-19.86,3.04,MID+z,.12,4.23,.17)
 }
 box(gardens,sand,-20.66,5.24,MID,3.71,.19,8.7);
 box(gardens,redClay,-20.66,5.1,MID,3.6,.146,8.57);
 box(gardens,0x627875,-20.66,1.01,MID,3.49,1.95,16.84);
 box(gardens,sand,-20.66,2.02,MID,3.62,.14,16.98);
 const station=group(gardens,-19.33,4.46,MID);
 box(station,teal,0,0,0,.122,1.1,5.2);
 label(room,'T1  鹤鸣湖站',-19.25,4.49,MID,4.57,.71,'#d7fcff').rotation.y=pi*.5;
 box(details,0xe4d6bd,-24,1.19,MID,4.5,.83,117);
 for(let side of [-1,1])box(details,0x3e5c60,-24+side*.81,1.62,MID,.135,.118,117);
 for(let j=-6;j<7;j++){
  box(details,0x416469,-24,.15,MID+j*9,1.65,2.31,2.1);
  cyl(details,0x29485c,-26.12,3.87,MID+j*9,.065,6,'y',6);
  box(details,0x496171,-24.98,6.81,MID+j*9,2.54,.085,.1)
 }
 for(const pad of springs){
  const g=group(details,pad.x,1.018,pad.z);if(pad.sign<0)g.rotation.y=pi;
  cyl(g,teal,0,.038,0,1.41,.09,'y',8);
  cyl(g,0xffba19,0,.093,0,1.295,.035,'y',8,true);
  cyl(g,0x442f26,0,.117,0,1.112,.019,'y',8);
  for(let k=-1;k<=1;k++)for(let s of [-1,1]){
   box(g,0xffd250,s*.32,.139,k*.44,.816,.026,.184,true).rotation.y=-s*.589
  }
  const led=new T.Mesh(new T.RingGeometry(1.25,1.32,36),new T.MeshBasicMaterial({color:0xffe376,transparent:true,opacity:.8,depthWrite:false,side:T.DoubleSide}));
  led.rotation.x=-pi/2;led.position.set(pad.x,1.21,pad.z);room.add(led);
  indicators.push(led);
 }
 // Wayfinding marks sit on actual support faces. They never block a crossing.
 for(const side of [-1,1]){
  for(let k=0;k<4;k++)for(let s of [-1,1])
   {
    const x=4.68*side+s*.315,z=MID+side*(11.88+k*.86);
    box(details,teal,x,1.012,z,.844,.016,.248).rotation.y=-s*side*.51;
    box(details,0xffcf38,x,1.027,z,.776,.014,.14,true).rotation.y=-s*side*.51
   }
  const plate=group(details,side*7.278,2.56,MID);plate.rotation.y=-side*pi*.5;
  box(plate,teal,0,0,0,2.98,1.11,.09);
  const sign=label(room,'鹤 鸣 湖',side*7.21,2.58,MID,2.56,.76,'#fff3c4');sign.rotation.y=plate.rotation.y;
  box(details,teal,0,4.36,MID+side*2.366,2.36,.406,.052);
  const text=label(room,'W B U',0,4.36,MID+side*2.402,1.52,.31,'#ffda8c');if(side<0)text.rotation.y=pi
 }
 bake(gardens);bake(details,true);
 let nextTry=0,loaded=false;
 function install(models){
  function add(key,x,y,z,rot,scale){
   const m=models.get(key).clone();m.position.set(x,y,MID+z);m.rotation.y=rot;m.scale.set(...scale);room.add(m);return m
  }
  add('Library_4in1',0,.15,-48,0,[.342,.421,.302]);
  add('Zhiyuan_Building',0,.16,49,pi,[.35,.435,.295]);
  add('Zhiyuan_Plaza_Monument',0,.185,34,pi,[.129,.277,.129]);
  add('Gym_MultiFunction',55,.22,3,-pi*.5,[.48,.6,.43]);
  add('CentralAxisGate',-39,.16,0,pi*.5,[.448,.49,.49]);
  for(let i=0;i<3;i++){
   trams.push(add('T1_Tram',-24,1.705,i*11,0,[.87,.83,.446]));
   const bird=add('BlackSwan_0',22,-.404,i*4,.45,[1.66,1.46,1.66]);birds.push(bird)
  }
  loaded=true;room.userData.landmarks=true
 }
 function load(){
  nextTry=Infinity;
  campusModels().then(install).catch(()=>{nextTry=performance.now()+4500})
 }
 load();
 const tick=(t)=>{
  if(!loaded&&performance.now()>nextTry)load();
  for(let i=0;i<birds.length;i++){
   birds[i].position.z=MID+Math.sin(t*.143)*11+i*3.72-4;
   birds[i].position.x=21.8+Math.sin(t*.484+i*1.37);
   birds[i].position.y=-.44+.032*Math.sin(t*3.13+i);
   birds[i].rotation.y=Math.atan2(.48*Math.cos(t*.484+i*1.37),1.57*Math.cos(t*.143))+pi;
   trams[i].position.z=MID+(t*4.21+63)%155-91+i*11.21;
  }
  for(const m of indicators){
   const f=(t*1.22)%1;
   m.position.y=1.18+.47*f;m.scale.setScalar(1+.21*f);m.material.opacity=.94*(1-f)
  }
 };
 return {room,dome,tick,surface}
}
