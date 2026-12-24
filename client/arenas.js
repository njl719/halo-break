// A scene is built on first visit. Static detail is batched by material.
// Scenery never supplies collision data: that comes from shared/combat.mjs.
let courtyard=[],dayDome,skyLamps;
const districts=[];
function registerArenas(){
 const extension=group(world);
 buildTerraces(0,extension);
 resetSolids(0);
 dayDome=cam.userData.sky;
 courtyard=world.children.filter(m=>m!==dayDome&&!m.isLight&&!medics.some(p=>p.g===m));
 skyLamps=world.children.filter(m=>m.isHemisphereLight||m.isDirectionalLight)
}
function selectArena(index=0){
 if(index===currentMap)return;
 const night=index===1;
 for(const obj of courtyard)obj.visible=!index;
 dayDome.visible=!index;
 for(const item of districts)if(item)item.room.visible=false;
 if(index){
  if(!districts[index])districts[index]=makeDistrict(index);
  const item=districts[index];
  item.room.visible=true;cam.userData.sky=item.dome
 }else cam.userData.sky=dayDome;
 cam.userData.sky.position.copy(cam.position);
 currentMap=index;
 $('miniPlan').hidden=index!==SCHOOL;
 const sets=[
  [0xe8c6bf,.012,0xe4f2ff,0x9497b7,1.63,0xffebc8,3.32,0x94cfff,1.35],
  [0x596eaa,.018,0xacd1ff,0x8e90ca,1.37,0xbacaff,2.18,0xffb2c5,1.42],
  [0xffd9a1,.015,0xdaf5ff,0xffc486,1.22,0xfff4d3,3.18,0x97cfff,1.16],
  [0xffe2ca,.0107,0xd6f4ff,0xcf9b84,1.56,0xffe3bb,3.12,0x9bdaff,1.23],
  [0xcbe0eb,.00195,0xf2f7ff,0xb8bdd1,1.53,0xfff6ef,2.0,0xe4f1fc,.59]
 ][index];
 const [fog,density,h,base,hi,s,si,f,fi]=sets,[ambient,sunLight,fill]=skyLamps;
 world.fog.color.setHex(fog);world.fog.density=density;
 ambient.color.setHex(h);ambient.groundColor.setHex(base);ambient.intensity=hi;
 sunLight.color.setHex(s);sunLight.intensity=si;
 fill.color.setHex(f);fill.intensity=fi;
 const large=index===SCHOOL,sc=large?430:35;
 cam.far=large?1750:420;cam.updateProjectionMatrix();
 if(large)sunLight.position.set(360,625,207);else sunLight.position.set(-17,31,-27);
 Object.assign(sunLight.shadow.camera,{left:-sc,right:sc,top:sc,bottom:-sc,far:large?1650:100});
 sunLight.shadow.normalBias=large?(compactGraphics?.25:.165):.025;
 sunLight.shadow.bias=large?(compactGraphics?-.00046:-.000225):-.00025;
 sunLight.shadow.camera.updateProjectionMatrix();
 resetSolids(index);
 for(let p of medics)p.g.visible=!index&&!activeRound();
 gpu.shadowMap.needsUpdate=true
}
function animateArena(t,dt){
 if(!currentMap){breeze(t);return}
 const item=districts[currentMap];
 if(item.surface)item.surface.uniforms.time.value=t;
 item.tick(t,dt)
}
function makeDistrict(id){
 const room=group(world),night=id===1,deck=group(room),props=group(room),horizon=group(room);
 const dome=new T.Mesh(dayDome.geometry,new T.ShaderMaterial({
  uniforms:{twilight:{value:night?1:0}},depthTest:false,depthWrite:false,
  vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`
   uniform float twilight;
   varying vec3 dir;
   float hash(vec2 p){return fract(sin(dot(p,vec2(457.5,35.7)))*6461.37);}
   float noise(vec2 p){
    vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),u.x),u.y);
   }
   void main(){
    vec3 d=normalize(dir);float h=max(0.,d.y);
    vec2 p=d.xz/(h+.16)*vec2(3.3,5.1);
    float cloud=noise(p)*.55+noise(p*2.17)*.28+noise(p*5.9)*.12+noise(p*13.8)*.05;
    vec3 c;
    if(twilight>.5){
     c=mix(vec3(1.,.48,.37),vec3(.47,.39,.68),smoothstep(.015,.34,h));
     c=mix(c,vec3(.015,.054,.191),smoothstep(.19,.75,h));
     float sun=length(d-normalize(vec3(.405,.405,-1.)));
     c+=vec3(1.,.24,.08)*.75*exp(-sun*5.);
     float band=step(.21,fract((d.y+.06)*61.))+step(.32,d.y);
     c=mix(c,mix(vec3(1.,.34,.21),vec3(1.,.94,.7),smoothstep(.19,.5,h)),(1.-smoothstep(.184,.187,sun))*min(1.,band));
     vec2 dots=d.xy*280.;
     c+=vec3(.65,.87,1.)*step(.985,hash(floor(dots)))*(1.-smoothstep(.015,.22,length(fract(dots)-.5)))*smoothstep(.38,.67,h);
     c=mix(c,vec3(.31,.31,.57),smoothstep(.57,.78,cloud)*(1.-smoothstep(.32,.7,h))*.81);
    }else{
     c=mix(vec3(1.,.89,.65),vec3(.29,.74,.86),smoothstep(.018,.29,h));
     c=mix(c,vec3(.039,.265,.58),smoothstep(.19,.915,h));
     float sun=length(d-normalize(vec3(-.46,.51,-1.)));
     c+=vec3(1.,.81,.38)*(.63*exp(-sun*5.)+.64*exp(-sun*22.));
     c=mix(c,vec3(1.,1.,.91),1.-smoothstep(.077,.078,sun));
     c=mix(c,vec3(1.,.974,.886),smoothstep(.54,.78,cloud)*(1.-smoothstep(.32,.62,h))*.83);
    }
    vec3 below=twilight>.5?vec3(.146,.27,.48):vec3(.8,.76,.58);
    c=mix(below,c,smoothstep(-.27,.03,d.y));
    gl_FragColor=vec4(c,1.);
   }`
 }));
 dome.frustumCulled=false;dome.renderOrder=-500;room.add(dome);
 if(id===SCHOOL)return buildUniversity(room,dome);
 buildTerraces(id,room);
 if(id===LAKE)return makeCampus(room,dome);
 const rects=layouts[id].filter(b=>b[6]==='core');
 const surface=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  uniforms:{time:{value:0},pier:{value:+night},cover:{value:rects.map(([x,z,w,d])=>new T.Vector4(x,z,w*.5,d*.5))}},
  vertexShader:`varying vec3 pt;void main(){pt=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`
   varying vec3 pt;uniform vec4 cover[${rects.length}];uniform float pier,time;
   float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
   void main(){
    vec2 p=pt.xz;
    float ao=0.;
    for(int i=0;i<${rects.length};i++){
     vec2 a=max(abs(p-cover[i].xy)-cover[i].zw,vec2(0.));
     float d=dot(a,a);
     ao+=.52/(1.+d*25.)+.22/(1.+d*2.8);
    }
    float wet=hash(floor(p*vec2(23.,76.))),grain=hash(floor(p*102.));
    vec3 tint;float alpha;
    if(pier>.5){
     vec3 lane=p.x<0.?vec3(.036,.795,1.):vec3(1.,.13,.36);
     float flare=.45/(1.+2.*abs(abs(p.x)-6.26))+.27/(1.+abs(abs(p.x)-2.6)*6.);
     vec2 reflected=reflect(normalize(pt-cameraPosition),vec3(0.,1.,0.)).xz;
     float glow=pow(max(0.,1.-abs(reflected.x-.36)),8.)*.23;
     tint=lane*(1.-min(1.,ao))*.68+vec3(.48,.25,.097)*glow;
     alpha=flare*(.68+.48*wet)+glow*wet+.081*grain;
    }else{
     tint=vec3(.56,.28,.11);alpha=.043+grain*.11+wet*.083;
    }
    float shade=min(.84,ao);
    gl_FragColor=vec4(mix(tint,pier>.5?vec3(.019,.031,.095):vec3(.24,.114,.11),min(1.,2.1*shade)),max(shade,alpha));
   }`
 });
 const glaze=new T.Mesh(new T.PlaneGeometry(15,32).rotateX(-pi/2).translate(0,1.006,-12.7),surface);
 room.add(glaze);
 const randMap=(()=>{let idSeed=543*id;return ()=>((idSeed=Math.imul(1664525,idSeed)+1013904223>>>0)/4294967296)})();
 const tick=(night?makeHarbor:makeOasis)({room,props,deck,horizon,rects,r:randMap});
 bake(deck);bake(props,true);bake(horizon);
 return {room,dome,tick,surface}
}

function makeHarbor({room,props,deck,horizon,rects,r}){
 const cyanLight=0x40f6ff,rose=0xff4577,warning=0xffad45,metal=0x344864,line=0x668199;
 const blue=0x156886,mauve=0x734070,panelDark=0x162b44;
 box(deck,panelDark,0,.58,-12.7,15,.8,32.1);
 for(let i=-3;i<=3;i++)for(let j=0;j<16;j++){
  const x=i*2.1,z=2.3-2*j;
  box(deck,[0x43536a,0x526078,0x465a79][Math.floor(r()*3)],x,.97,z,2.084,.06,1.98);
  if(Math.abs(i)===3||i===0&&j%3===0){
   for(let k=0;k<7;k++)box(deck,ink,x-.39+k*.13,1.003,z+.78,.07,.009,.18)
  }
 }
 for(let s of [-1,1]){
  const neon=s<0?cyanLight:rose;
  for(let z=2;z>=-28;z-=3){
   box(deck,neon,s*6.51,1.01,z,.042,.016,2.85,true);
   box(deck,steel,s*2.61,1.01,z,.045,.017,2.6);
   for(let k=0;k<4;k++)box(deck,warning,s*5.93,1.01,z-k*.159,.29,.014,.082).rotation.y=-s*.47
  }
  for(let z of [-3.61,-21.79]){
   const sign=group(deck,0,1.02,z);
   sign.rotation.y=z< -13?pi:0;
   box(sign,steel,s*.29,0,0,.74,.016,.109).rotation.y=-s*.62
  }
 }
 function container(x,z,w,d,top,i){
  const g=group(props,x,(1+top)*.5,z),h=top-1;
  const tall=h>1.55,accent=tall?[blue,0x9d493d,0x236080,mauve][i%4]:metal;
  const neon=x<0?cyanLight:rose;
  box(g,panelDark,0,0,0,w,h,d);
  for(let a=0;a<4;a++){
   const face=group(g);face.rotation.y=a*pi/2;
   const span=a%2?d:w,depth=(a%2?w:d)*.5;
   box(face,accent,0,0,depth,span-.15,h-.14,.04);
   const n=Math.floor(span/.265);
   for(let k=1;k<n;k++)box(face,tall?metal:panelDark,span*(k/n-.5),0,depth+.034,.081,h-.28,.066);
   box(face,ink,0,h*.5-.195,depth+.052,span-.12,.16,.067);
   box(face,neon,(span-.28)*-.19,h*.5-.188,depth+.09,(span-.28)*.48,.045,.02,true);
   box(face,ivory,-span/2+.135,-.06,depth+.064,.084,h*.54,.085);
   box(face,warning,-span/2+.135,.11,depth+.111,.084,h*.112,.012);
   for(let side of [-1,1])box(face,steel,0,side*(h/2-.055),depth+.018,span-.03,.11,.08);
   if(a%2===0){
    box(face,panelDark,.021,-.053,depth+.08,.7,.47,.04);
    for(let j=0;j<3;j++)box(face,j===0?warning:ivory,-.155+j*.17,-.053,depth+.11,.106,.27,.04).rotation.z=-.38;
    if(span>2.28&&tall){
     const m=label(room,'C-'+(10+i),x+(a?-1:1)*span*.242,top-.6,z+(a?-1:1)*(depth+.09),.67,.21,'#fff1dc');
     m.rotation.y=a*pi/2
    }
   }
  }
  for(let s of [-1,1])box(g,line,s*(w*.5-.13),h*.5,0,.18,.045,d-.04)
 }
 rects.forEach(([x,z,w,d,y],i)=>{
  container(x,z,w,d,y,i)
 });
 // Offset towers and light bands shape the skyline outside the play space.
 box(horizon,0x124165,0,-1.8,-13,462,1,468);
 // Pontoons separate the wet dock from its skyline.
 for(const side of [-1,1]){
  box(horizon,0x1c3652,20*side,.14,MID,10,1.64,53);
  box(horizon,0x335770,20*side,.968,MID,10,.083,53);
  for(let k=-6;k<=6;k++){
   const z=MID+4.1*k;
   box(horizon,0x263145,15.02*side,.11,z,.31,1.82,1.35);
   box(horizon,k%2?cyanLight:rose,14.83*side,.57,z,.049,.37,1.16,true)
  }
  box(horizon,0x1e3658,0,-.32,MID+side*28,42,2.02,9.3);
  for(let j=-8;j<=8;j++){
   const x=3.34*j;
   box(horizon,0x4b5b85,x,.705,MID+side*24,3.15,.12,.6)
  }
 }
 for(let j=0;j<94;j++){
  const a=2*pi*j/94,d=36+32*r(),x=Math.sin(a)*d,z=Math.cos(a)*d-12.7;
  const w=2.4+r()*4.9,height=4.7+Math.pow(r(),2.5)*22;
  const litWindow=[0xffc790,0x69ddff,0xbe80d8,0x91aeef][j%4];
  const b=group(horizon,x,0,z);b.rotation.y=a+pi;
  box(b,[0x222949,0x283855,0x18283d][j%3],0,height*.5-1,0,w,height,w*.81);
  box(b,metal,0,height-1,0,w*.8,.83,w*.7);
  if(j%3===0){
   box(b,slate,0,height+.6,0,.14,3.4,.14);
   box(b,rose,0,height+2.32,0,.14,.17,.14,true)
  }
  for(let k=1;k<height-1.7;k+=1.24)if(r()<.52)box(b,litWindow,(r()-.5)*w*.24,k,w*.41,w*(.22+.52*r()),.108,.076,true);
  if(j%4===0)box(b,litWindow,-w*.35,height*.6,w*.407,.128,height*.57,.06,true)
 }
 const booms=[];
 for(let i=0;i<4;i++){
  const mirror=i%2?1:-1,far=i>1;
  const g=group(horizon,mirror*(far?11:13),-.8,far?-42:16);
  g.rotation.y=mirror*(far?.42:-.45);
  const lacquer=i%2?0xc3603d:0xe9903c;
  for(let side of [-1,1]){
   beam(g,V(side*2,0,0),V(side*.65,8.9,0),.34,lacquer);
   for(let k=0;k<4;k++)beam(g,V(side*(1.92-.31*k),k*2,0),V(-side*(1.65-.31*k),k*2+2,0),.089,metal);
   beam(g,V(0,12,0),V(side*5,8.6,0),.054,ink)
  }
  box(g,metal,0,9.8,0,1.03,5.1,1.26);
  box(g,lacquer,0,8.29,0,14,.37,1.4);
  box(g,lacquer,0,9.22,0,14,.18,1.4);
  for(let j=-6;j<=6;j++)box(g,lacquer,j,8.73,0,.16,1.4,.64).rotation.z=(j%2?1:-1)*.79;
  box(g,ink,mirror*5.5,7.62,0,2.68,1.47,1.64);
  box(g,warning,mirror*5.5,8.93,.73,2.38,.108,.09,true);
  box(g,rose,0,12.48,0,.25,.25,.25,true);
  const suspended=group(room);
  suspended.position.set(g.position.x-mirror*4.16,4.71,g.position.z+(far?1.22:-1.22));
  for(let s of [-1,1])box(suspended,ink,s*1.2,1.84,0,.034,3.25,.034);
  box(suspended,metal,0,0,0,3.4,1.49,1.62);
  for(let s of [-1,1])box(suspended,warning,s*1.27,0,0,.14,1.53,1.66);
  bake(suspended);booms.push(suspended)
 }
 for(let side of [-1,1]){
  const z=side<0?-39:14,x=side*3.46;
  const plate=group(horizon,x,4.9,z);plate.rotation.y=z<0?0:pi;
  box(plate,ink,0,0,0,6.52,2.6,.38);
  for(let s of [-1,1]){
   box(plate,s===1?rose:cyanLight,0,s*1.17,.23,6.42,.08,.05,true);
   box(plate,steel,s*2.33,-3.97,0,.35,6,.39)
  }
  const sign=label(room,'PIER  09',x,4.92,z+.25*(z<0?1:-1),5.45,1.31,'#95f8ff');sign.rotation.y=plate.rotation.y;
  for(let j=0;j<7;j++){
   const vessel=group(horizon,side*(17+r()*5),1.8,-25+j*4.7);
   vessel.rotation.y=pi*.5;
   for(let k=0;k<1+(j%3);k++){
    box(vessel,[blue,0x934058,0x483d70][(j+k)%3],0,k*1.72,0,4.52,1.69,2.1);
    for(let s of [-1,1])box(vessel,metal,s*1.74,k*1.72,0,.14,1.72,2.16)
   }
  }
 }
 // Small drops drift well behind the reticle. No screen-space rain layer.
 const rain=new T.InstancedMesh(cube,new T.MeshBasicMaterial({color:0xaccfff,transparent:true,opacity:.29,depthWrite:false}),touchMode?108:208);
 room.add(rain);rain.frustumCulled=false;
 return t=>{
  for(let i=0;i<booms.length;i++)booms[i].position.y=4.51+Math.sin(.47*t+i*2)*.73;
  for(let i=0;i<rain.count;i++){
   petal.position.set((i*7.01+.43*t)%26-13,14-(i*3.7+t*8)%14,(i*6.31)%44-35);
   petal.rotation.set(0,0,.071);petal.scale.set(.008,.123,.008);petal.updateMatrix();rain.setMatrixAt(i,petal.matrix)
  }
  rain.instanceMatrix.needsUpdate=true
 }
}

function makeOasis({room,props,deck,horizon,rects,r}){
 const stone=0xd9a66a,cream=0xffe6ae,shade=0x9b5334,ochre=0xc77845,green=0x19777e,
  darkGreen=0x19505a,inlay=0x5dddc4,glint=0xffcb57;
 box(deck,shade,0,.49,-12.7,15,.98,32.1);
 for(let i=-4;i<=4;i++)for(let j=0;j<19;j++){
  const x=i*1.68,z=2.42-j*1.68;
  box(deck,[0xe2b785,0xe0ae76,0xe4b579,0xe8ba80][Math.floor(r()*4)],x,.94,z,1.667,.12,1.667)
 }
 for(let s of [-1,1]){
  for(let x of [2.92,6.21]){
   box(deck,x>4?green:ochre,s*x,1.002,-12.7,.162,.006,31.8);
   for(let k of [-1,1])box(deck,cream,s*x+k*.138,1.002,-12.7,.044,.007,31.8);
   for(let j=0;j<22;j++)box(deck,cream,s*x,1.006,2.55-1.43*j,.177,.008,.177).rotation.y=pi*.25
  }
 }
 for(let radius of [3.4,3.61,3.9,5.12]){
  const ring=mesh(deck,new T.RingGeometry(radius-.064,radius,64),radius<3.5?green:ochre,0,1.012,-12.7);
  ring.rotation.x=-pi*.5
 }
 for(let i=0;i<32;i++){
  let a=i*pi/16;
  box(deck,darkGreen,Math.sin(a)*3.75,1.012,-12.7+Math.cos(a)*3.75,.09,.005,i%4?.18:.38).rotation.y=a
 }
 // Friezes are aligned to the visible side of each cover volume.
 function frieze(g,w,h,d,i){
  const primary=i%2?green:0xaf402a;
  for(let j=0;j<4;j++){
   const face=group(g);face.rotation.y=j*pi/2;
   const wide=(j%2?d:w)-.15,depth=(j%2?w:d)*.5;
   const k=clamp(wide/2,.64,1)*Math.min(1,h/1.9);
   box(face,shade,0,h-.432,depth,wide,.273,.046);
   box(face,primary,0,h-.442,depth+.031,wide-.04,.19,.04);
   for(let t=0;t<Math.floor(wide/.31);t++)box(face,cream,-wide*.5+.18+t*.31,h-.442,depth+.058,.097,.097,.018).rotation.z=pi/4;
   box(face,ochre,0,h*.46,depth-.005,wide-.11,.024,.025);
   for(let s of [-1,1]){
    box(face,cream,s*(wide/2-.097),h*.49,depth+.012,.092,Math.max(.11,h-.66),.051);
    box(face,0xb4845b,s*(wide/2-.086),h*.26,depth+.046,.145,.063,.056)
   }
   const crest=group(face,0,h*.417,depth+.052);crest.scale.setScalar(k);
   box(crest,primary,0,0,0,.53,.53,.086).rotation.z=pi/4;
   box(crest,glint,0,0,.052,.351,.351,.052).rotation.z=pi/4;
   box(crest,darkGreen,0,0,.092,.22,.22,.048).rotation.z=pi/4;
   box(crest,inlay,0,0,.13,.105,.105,.035,true).rotation.z=pi/4
  }
 }
 rects.forEach(([x,z,w,d,top],i)=>{
  const g=group(props,x,1,z),h=top-1;
  box(g,stone,0,h*.49,0,w-.04,h*.97,d-.04);
   box(g,ochre,0,.11,0,w+.018,.22,d+.018);
   box(g,cream,0,h-.084,0,w+.042,.168,d+.042);
   box(g,shade,0,h-.201,0,w+.014,.057,d+.014);
   frieze(g,w,h,d,i);
   if(h>3){
    for(let k=0;k<4;k++){
     const face=group(g);face.rotation.y=k*pi/2;
     box(face,darkGreen,0,2.18,w*.5,.365,.86,.046);
     for(let j of [-1,1])box(face,glint,j*.094,2.27,w*.5+.031,.054,.46,.044).rotation.z=-j*.32
    }
   }
 });
 function arch(x,y,z,rot,s=1){
  const base=group(horizon,x,y,z);base.rotation.y=rot;base.scale.setScalar(s);
  for(let sign of [-1,1]){
   const c=group(base,sign*3.91,0,0);
   box(c,stone,0,2.61,0,1.36,5.32,1.6);
   box(c,green,0,4.43,0,1.51,.45,1.74);
   for(let h of [.68,1.39,3.92,4.73])box(c,cream,0,h,0,1.59,.14,1.86);
   for(let h of [1.68,2.44,3.24])box(c,ochre,0,h,0,1.37,.035,1.61);
   box(c,ochre,0,.43,0,1.88,.86,2.02);
   box(c,green,0,2.61,.84,.54,.54,.075).rotation.z=pi/4;
   box(c,glint,0,2.61,.9,.316,.316,.07).rotation.z=pi/4
  }
  for(let i=-6;i<=6;i++){
   const angle=i*pi/13;
   box(base,i===0?green:i%2?stone:cream,3.91*Math.sin(angle),5.11+3.91*Math.cos(angle),0,1.064,i===0?1.84:1.4,1.57).rotation.z=-angle;
   box(base,ochre,3.91*Math.sin(angle),5.11+3.91*Math.cos(angle),.796,.034,1.4,.048).rotation.z=-angle
  }
  cyl(base,glint,0,9.03,.85,.419,.14,'z',12);cyl(base,darkGreen,0,9.03,.966,.282,.14,'z',12)
 }
 for(let side of [-1,1]){
  arch(0,-.12,side===1?10.5:-35.9,side===1?pi:0,.98);
  for(let k=0;k<3;k++)arch(side*16.9,-.31,-3.43-k*9.31,-side*pi/2,k===1?1.03:.93);
  box(horizon,stone,side*18.45,-.7,-12.7,7.77,3.14,36.55);
  const gate=group(horizon,side*15.99,0,-12.7);
  gate.rotation.y=-side*pi/2;
  box(gate,darkGreen,0,2.81,0,2.77,5.83,.61);
  box(gate,green,0,3.7,.33,2.53,3.18,.112);
  for(let i of [-1,1])box(gate,glint,i*1.14,3.7,.416,.068,3.17,.044);
  const letter=label(room,side<0?'A':'B',side*15.49,3.78,-12.7,1.77,1.96,'#ffe899');
  letter.rotation.y=-side*pi/2;
  box(horizon,stone,0,-.7,side===1?12.61:-38.0,22,3.15,7.41)
 }
 // Layered mesas and a moving astronomical instrument bracket the central court.
 for(let i=0;i<48;i++){
  let a=i*pi/24,d=40+r()*49,h=5+r()*18,x=Math.sin(a)*d,z=Math.cos(a)*d-13;
  const base=group(horizon,x,-1,z);base.rotation.y=r()*pi;
  let radius=4+r()*8.4;
  for(let k=0;k<4;k++){
   const color=[0xcc7852,0xdd9164,0xb65a3e,0xe7a16e][k];
   const next=radius*(k===2?.74:.91);
   mesh(base,new T.CylinderGeometry(next,radius,h*.26,7),color,0,(k+.5)*h*.25,0);radius=next
  }
 }
 box(horizon,0xffce8b,0,-2,-13,244,2.74,244);
 for(let a of [-1,1]){
  for(let j=0;j<2;j++){
   const base=group(horizon,a*(26+18*j),-.37,a===-1?-47:23);
   mesh(base,new T.ConeGeometry(18-j*4,20-j*6,4),stone,0,9-j*3,0).rotation.y=.63;
   mesh(base,new T.ConeGeometry(3,3.33,4),glint,0,17.62-j*6,0).rotation.y=.63
  }
 }
 function palmTree(x,z,h){
  const base=group(horizon,x,.05,z),bend=1.34*(r()-.5);
  for(let k=0;k<8;k++){
   const bottom=V(bend*(k/8)**2,k*h/8,0),top=V(bend*((k+1)/8)**2,(k+1)*h/8,0);
   beam(base,bottom,top,.32-k*.017,k%2?0x773b30:0xa35c3e,.29-k*.017,8)
  }
  for(let j=0;j<11;j++){
   const branch=group(base,bend,h,0),size=2.57+r()*1.43;
   branch.rotation.y=j*2.396;branch.rotation.z=r()*.67-.18;
   const leafColor=[0x19815e,0x59a259,0x11645c,0x659b41][j%4];
   const points=[];
   for(let k=0;k<=6;k++){
    let t=k/6,mid=size*(.83*t-t*t),minor=.376*Math.sin(t*pi);
    points.push([V(size*t,mid-minor*.46,-minor),V(size*t,mid+.072,0),V(size*t,mid-minor*.55,minor)])
   }
   const xyz=[];
   for(let k=0;k<6;k++)for(let f=0;f<2;f++){
    const t=[points[k][f],points[k][f+1],points[k+1][f],points[k+1][f],points[k][f+1],points[k+1][f+1]];
    for(let v of t.concat(t.slice().reverse()))xyz.push(...v.toArray())
   }
   const leaf=new T.BufferGeometry();
   leaf.setAttribute('position',new T.Float32BufferAttribute(xyz,3));leaf.computeVertexNormals();
   mesh(branch,leaf,leafColor,0,0,0)
  }
 }
 for(let s of [-1,1])for(let z of [-32,-22,-5.41,5.37])palmTree(s*(16.25+r()*3.52),z,5.6+3.14*r());
 const devices=[];
 for(let z of [-39,14.24]){
  const disk=group(room,0,6.46,z);
  for(let i=0;i<3;i++){
   const wheel=group(disk);
   const hoop=mesh(wheel,new T.TorusGeometry(2.49-i*.398,.071,7,56),i===1?green:glint,0,0,0);
   hoop.rotation.z=i;
   for(let j=0;j<8;j++){
    const angle=pi*j*.25,rad=2.49-i*.398;
    box(wheel,i===1?glint:darkGreen,rad*Math.sin(angle),rad*Math.cos(angle),0,.24,.39,.28).rotation.z=-angle
   }
   bake(wheel);devices.push({wheel,i})
  }
  const orb=group(disk);
  mesh(orb,new T.IcosahedronGeometry(.81,0),0xffbe41,0,0,0,true);
  mesh(orb,new T.OctahedronGeometry(1.27),0xffe689,0,0,0,true);
  bake(orb);devices.push({wheel:orb,i:3})
 }
 const dust=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({color:0xffedaa,size:.047,opacity:.84,transparent:true,depthWrite:false}));
 dust.geometry.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:160},()=>[r()*21-11,r()*9.5,-32+r()*36]).flat(),3));
 room.add(dust);
 return t=>{
  for(const {wheel,i} of devices)wheel.rotation.set(i===1?.7:.22*Math.cos(t*.67+i),i===0?.31:i*1.63+t*.28,(i%2?1:-1)*t*.29);
  dust.position.set(Math.sin(t*.35)*1.83,.64*Math.sin(.75*t),Math.cos(.37*t)*2)
 }
}
