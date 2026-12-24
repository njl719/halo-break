import {SCHOOL,floorKind,schoolField,schoolFloor,activeDistrict,districtChanges} from '../shared/campus.mjs';
import {gunzipSync} from 'three/addons/libs/fflate.module.js';
import {gunspec, ROUND_MS, LIMIT, SHIELD_MS, avatarHit, validPose, layouts, mapNames, difficultyNames, walkable as testWalk, spawnSpot as pickSpawn, damageAt, wallRange as testRange} from '../shared/combat.mjs';
import {pools,kitNames,durations,recipe,readRecipe,describeDrop,difficultyAt,DROP_REACH,opinions} from '../shared/variants.mjs';
import {buildings,featured,indoorVenues,venueOf,frontZ,buildingAt,planOf,levelY,levelAt,inHouse,inWorld,TREADS,treadTop,treadBottom,treadMid,LEVEL,SLAB,SILL,OPEN,houseCeiling,entrances} from '../shared/interiors.mjs';
import {LAKE, MID, NET_RADIUS, DECK, HALF_X, HALF_Z, lakeBody, advanceBody, lakeSolids, springs, supportAt, feetOf, topAt} from '../shared/skyway.mjs';
let currentMap=0, runner=null;
const walkable=(p,r)=>testWalk(p,r,currentMap);
const wallRange=(o,d,limit)=>testRange(o,d,currentMap,currentMap===SCHOOL&&!!runner?.explore,limit);
const spawnSpot=(people,me,mode)=>pickSpawn(people,me,mode,currentMap,net?.room?activeDistrict(net.room,serverTime()):1,net?.room?.venue||0);
const touchMode=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0&&innerWidth<980;
let previousGun=1, net=null, detached=false, leaderboardHeld=false, horizontal=0,vertical=0,fireBuffer=0,swingX=0,swingY=0,cycle=0,brake=0,shortJump=0;
const activeRound=()=>!!net?.playing;
const setting=(key,fallback)=>{try{return localStorage['orbit.'+key]??fallback}catch{return fallback}};
const save=(key,value)=>{try{localStorage['orbit.'+key]=value}catch{}};
import * as T from 'three';
const $=id=>document.getElementById(id),pi=Math.PI,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),V=(...a)=>new T.Vector3(...a);
let seed=87;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const compactGraphics=Number(setting('quality','1'))<1;
const canvas=$('screen'),fx=$('effects'),ctx=fx.getContext('2d');
let W,H,A,S;
function initRenderer(){
 try{return new T.WebGLRenderer({canvas,antialias:!compactGraphics,alpha:false,powerPreference:'high-performance'})}
 catch(err){
  $('progress').textContent='需要 WebGL 2。请开启硬件加速，或使用新版 Chrome、Edge、Safari。';
  $('reloadPage').hidden=false;$('reloadPage').onclick=()=>location.reload();throw err
 }
}
const gpu=initRenderer();
canvas.addEventListener('webglcontextlost',()=>{
 $('loading').hidden=false;$('progress').textContent='图形连接中断，请重新加载。对局中可用当前页面重进房间。';$('reloadPage').hidden=false
});
gpu.autoClear=false;gpu.shadowMap.enabled=true;gpu.shadowMap.type=T.PCFShadowMap;gpu.shadowMap.autoUpdate=false;
const world=new T.Scene(),hand=new T.Scene(),cam=new T.PerspectiveCamera(66,.5,.15,420),eye=new T.PerspectiveCamera(55,.5,.01,8);
cam.position.set(0,3,0);world.fog=new T.FogExp2(0xe8c6bf,.012);
const skyScene=new T.Scene(),flatCam=new T.Camera();
const sky=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{ratio:{value:1}},vertexShader:`
varying vec2 v;
void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:`
varying vec2 v;
uniform float ratio;
float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float n(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);}
float f(vec2 p){return n(p)*.5+n(p*2.12)*.25+n(p*4.7)*.15+n(p*9.1)*.07+n(p*19.)*.03;}
void main(){
vec2 p=(v-.5)*vec2(5.24,2.62);
float h=p.y;
vec3 c=mix(vec3(1.,.76,.54),vec3(.235,.58,.88),smoothstep(.01,.26,h));
c=mix(c,vec3(.016,.062,.214),smoothstep(.18,.52,h));
vec2 cell=p*190.;
c+=smoothstep(.14,.38,h)*step(.966,hash(floor(cell)))*(.75-smoothstep(0.,.16,length(fract(cell)-.5))*.75);
vec2 a=p-vec2(.102+max(ratio-.65,0.)*.026,.305);
float r=.212;
float d=length(a)/r;
vec2 u=mat2(.91,.415,-.415,.91)*a;float rr=length(u*vec2(1.,7.))/r;
float rings=(smoothstep(1.28,1.3,rr)-smoothstep(2.08,2.1,rr))*(.3+.36*n(vec2(rr*98.,3.))+.2*sin(rr*47.));
rings+=.38*(smoothstep(2.15,2.16,rr)-smoothstep(2.2,2.21,rr));
if(u.y>0.)c=mix(c,vec3(1.,.89,.68),rings);
c+=vec3(.7,.46,.22)*exp(-abs(d-1.)*28.);
if(d<1.){
vec3 normal=vec3(a/r,sqrt(1.-d*d));float l=dot(normal,normalize(vec3(-.85,-.65,.06)));
float band=f(vec2(u.x*13.,u.y*128.+f(u*32.)*.8));
vec3 surface=mix(vec3(.12,.22,.51),vec3(1.,.61,.38),smoothstep(-.2,.96,l));
surface+=vec3(.38,.25,.19)*(band-.4)+pow(d,12.)*vec3(.39,.33,.28);
c=mix(c,surface,.85);}
if(u.y<0.)c=mix(c,vec3(1.,.85,.68),rings);
float sun=length(p-vec2(-.09,.135));
c+=vec3(1.,.64,.24)*(.6*exp(-sun*7.)+1.1*exp(-sun*35.));
c=mix(c,vec3(1.,1.,.88),1.-smoothstep(.030,.031,sun));
vec2 cp=p*vec2(6.,16.);float cl=f(cp+f(cp*1.4)*.82);
float cloud=f(cp*1.8+f(cp)*2.);
cl+=cloud*.4-.18;
float rays=f(vec2(atan(p.y-.135,p.x+.09)*18.,4.));
c+=vec3(.17,.11,.02)*rays*exp(-sun*3.);

c=mix(c,mix(vec3(1.,.89,.75),vec3(.69,.63,.76),smoothstep(.58,.77,cl)),smoothstep(.52,.62,cl)*(1.-smoothstep(.1,.36,h))*.95);
gl_FragColor=vec4(c,1.);
}`});
skyScene.add(new T.Mesh(new T.PlaneGeometry(2,2),sky));
let rt,adaptiveRatio=1,windowCost=0,windowFrames=0,windowFast=0;
function resize(){
if(document.body.classList.contains('filming'))return;
W=canvas.clientWidth;H=canvas.clientHeight;A=W/H;document.documentElement.style.fontSize=Math.min(W/100,H/171)+"px";S=Math.min(devicePixelRatio,touchMode?1.35:1.65,(touchMode?1536:2500)/W,(touchMode?1160:1660)/H,Number(setting("quality",touchMode?"1":"1.5")));
gpu.setPixelRatio(S*adaptiveRatio);gpu.setSize(W,H,false);fx.width=W*S;fx.height=H*S;ctx.setTransform(S,0,0,S,0,0);
for(const c of [cam,eye]){c.aspect=A;c.updateProjectionMatrix()}
if(rt)return;sky.uniforms.ratio.value=1.6;
rt?.dispose();rt=new T.WebGLRenderTarget(compactGraphics?1280:touchMode?2048:4096,compactGraphics?640:touchMode?1024:2048,{depthBuffer:false});gpu.setRenderTarget(rt);gpu.render(skyScene,flatCam);gpu.setRenderTarget(null);rt.texture.colorSpace=T.SRGBColorSpace;let sphere=new T.SphereGeometry(330,80,52);sphere.scale(-1,1,1);
let dome=new T.Mesh(sphere,new T.MeshBasicMaterial({map:rt.texture,fog:false,depthWrite:false}));
dome.rotation.y=-Math.PI/2;dome.frustumCulled=false;dome.renderOrder=-500;world.add(dome);cam.userData.sky=dome;
}
resize();addEventListener('resize',resize);
function lighting(scene,shadow){
scene.add(new T.HemisphereLight(0xe4f2ff,0x9497b7,1.63));
const sun=new T.DirectionalLight(0xffebc8,3.32);sun.position.set(-17,31,-27);scene.add(sun);
const fill=new T.DirectionalLight(0x94cfff,1.35);fill.position.set(5,6,10);scene.add(fill);
if(shadow){sun.target.position.z=-16;scene.add(sun.target);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-35,right:35,top:35,bottom:-35,far:100});sun.shadow.mapSize.setScalar(compactGraphics?1024:2048);sun.shadow.normalBias=.025;sun.shadow.bias=-.00025;gpu.shadowMap.needsUpdate=true}
}
lighting(world,true);lighting(hand,false);
const ink=0x101929,slate=0x33445a,steel=0x68829c,snow=0xe6eee9,orange=0xff6b11,red=0xd92815,aqua=0x52fff7,gold=0xffc528;
function group(parent,x=0,y=0,z=0){let g=new T.Group();parent.add(g);g.position.set(x,y,z);return g}
const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.58,metalness:.26,flatShading:true}),lit=new T.MeshBasicMaterial({vertexColors:true,fog:false});
function mesh(g,geo,c,x,y,z,light=false){
let m=new T.Mesh(geo,light?lit:mat);m.userData.tint=c;m.position.set(x,y,z);g.add(m);return m
}
const cube=new T.BoxGeometry();
function box(g,c,x,y,z,w,h,d,l=false){let m=mesh(g,cube,c,x,y,z,l);m.scale.set(w,h,d);return m}
function cyl(g,c,x,y,z,r,h,axis='y',s=12,l=false){
let m=mesh(g,new T.CylinderGeometry(r,r,h,s),c,x,y,z,l);if(axis==='z')m.rotation.x=pi/2;if(axis==='x')m.rotation.z=pi/2;return m}
function armor(g,c,x,y,z,w,h,d,k=.2){
const a=w/2,b=h/2,t=Math.min(w,h)*k;
let pts=[[-a+t,-b],[a-t,-b],[a,-b+t],[a,b-t],[a-t,b],[-a+t,b],[-a,b-t],[-a,-b+t]];
let shape=new T.Shape(pts.map(p=>new T.Vector2(...p)));
return mesh(g,new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:true,bevelSize:Math.min(w,h,d)*.039,bevelThickness:Math.min(w,h,d)*.04,bevelSegments:1}),c,x,y,z-d/2)}
// Preserve the exact triangle order, hard edges and smooth shading.
// Some props switch to a glossy material after batching. A pair of
// vertices may share an index when both position and normal agree.
const indexedSolids=new WeakMap();
function solidTopology(source){
 if(indexedSolids.has(source))return indexedSolids.get(source);
 const attribute=source.getAttribute('position'),normal=source.getAttribute('normal');
 const which=new Map(),vertices=[],normals=[],indices=[];
 const elements=source.index,triangles=elements?.count??attribute.count;
 const mapping=new Int32Array(attribute.count).fill(-1);
 for(let j=0;j<triangles;j++){
  const i=elements?elements.getX(j):j;
  if(mapping[i]<0){
   const x=attribute.getX(i),y=attribute.getY(i),z=attribute.getZ(i);
   const nx=normal?.getX(i)??0,ny=normal?.getY(i)??1,nz=normal?.getZ(i)??0;
   const key=x+','+y+','+z+','+nx+','+ny+','+nz;
   if(!which.has(key)){
    which.set(key,vertices.length/3);vertices.push(x,y,z);normals.push(nx,ny,nz)
   }
   mapping[i]=which.get(key)
  }
  indices.push(mapping[i])
 }
 const data={vertices:new Float32Array(vertices),normals:new Float32Array(normals),indices:new Uint32Array(indices)};
 indexedSolids.set(source,data);return data
}
// Compact devices can keep linear colours in 16 bits without losing dark
// albedo detail. The same attribute format works in the standard materials.
function vertexTints(n){return compactGraphics?new Uint16Array(n):new Float32Array(n)}
function storeTint(c,rgb,i){
 if(!compactGraphics){c.toArray(rgb,i);return}
 rgb[i]=Math.round(clamp(c.r)*65535);
 rgb[i+1]=Math.round(clamp(c.g)*65535);
 rgb[i+2]=Math.round(clamp(c.b)*65535)
}
function bake(g,cast=false){
 g.updateWorldMatrix(true,true);
 const inv=g.matrixWorld.clone().invert(),parts=[[],[]];
 g.traverse(m=>{
  if(!m.isMesh)return;
  parts[+(m.material===lit)].push({solid:solidTopology(m.geometry),
   transform:new T.Matrix4().multiplyMatrices(inv,m.matrixWorld),color:new T.Color(m.userData.tint)})
 });
 g.clear();
 for(const [i,p] of parts.entries()){
  if(!p.length)continue;
  const vert=p.reduce((n,r)=>n+r.solid.vertices.length,0);
  const length=p.reduce((n,r)=>n+r.solid.indices.length,0);
  const xyz=new Float32Array(vert),rgb=vertexTints(vert),normal=new Int8Array(vert);
  const faces=vert>=65535*3?new Uint32Array(length):new Uint16Array(length);
  const point=new T.Vector3(),normalMatrix=new T.Matrix3();
  let k=0,j=0;
  for(const {solid,transform,color} of p){
   const base=k/3,source=solid.vertices;
   normalMatrix.getNormalMatrix(transform);
   for(let v=0;v<source.length;v+=3,k+=3){
    point.fromArray(source,v).applyMatrix4(transform).toArray(xyz,k);
    storeTint(color,rgb,k);
    point.fromArray(solid.normals,v).applyNormalMatrix(normalMatrix).multiplyScalar(127);
    normal[k]=Math.round(point.x);normal[k+1]=Math.round(point.y);normal[k+2]=Math.round(point.z)
   }
   for(const id of solid.indices)faces[j++]=id+base
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(xyz,3));
  geometry.setAttribute('color',new T.BufferAttribute(rgb,3,compactGraphics));
  geometry.setAttribute('normal',new T.BufferAttribute(normal,3,true));
  geometry.setIndex(new T.BufferAttribute(faces,1));
  const m=new T.Mesh(geometry,i?lit:mat);
  m.castShadow=cast&&!i;m.receiveShadow=!i;g.add(m)
 }
 return g
}
function label(g,str,x,y,z,w,h,c='#f5f1de'){
let a=document.createElement('canvas');a.width=512;a.height=160;let pen=a.getContext('2d');pen.font='900 150px Arial';pen.fillStyle=c;pen.textAlign='center';pen.fillText(str,256,136,504);let tx=new T.CanvasTexture(a);tx.colorSpace=T.SRGBColorSpace;
let m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tx,alphaTest:.4}));m.position.set(x,y,z);g.add(m);return m}
mat.onBeforeCompile=shader=>{
shader.vertexShader='varying vec3 vLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvLocal=position;');
shader.fragmentShader='varying vec3 vLocal;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
#include <color_fragment>
vec3 pgrid=abs(fract(vLocal*1.5)-.5);

float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
float panel=step(.489,max(pgrid.x,pgrid.z))*step(.4,abs(vLocal.z));
diffuseColor.rgb*=(.96+grain*.075-.098*panel);
`);
};

// Floating station, terraced basalt and garden roofs.
const jade=0x147d83,brass=0xefae51,clay=0xbe382c,ivory=0xece6d9,navy=0x162841;
function beam(g,a,b,r,c,r2=r,n=7){
 let axis=b.clone().sub(a),m=mesh(g,new T.CylinderGeometry(r2,r,axis.length(),n),c,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);
 m.quaternion.setFromUnitVectors(V(0,1,0),axis.normalize());return m
}
const city=group(world);
for(let i=0;i<66;i++){
 let x=rand()*210-105,z=-58-rand()*82,y=rand()*27-11+Math.min(12,Math.abs(x)*.16),r=rand()*6+2;
 for(let j=0;j<4;j++){
 let p=x+(rand()-.5)*r*2,h=y-rand()*9;
 beam(city,V(p,h-67,z),V(p,h,z),r*1.4,j%2?0x354765:0x475f76,r*.58,6);
 cyl(city,0x26675e,p,h,z,r*.6,.57,'y',6)
 }
}
for(let i=0;i<28;i++){
 let x=(rand()-.5)*200,y=rand()*9-10,z=-52-rand()*76;
 box(city,steel,x,y-22,z,3.2,44,3.2);
 box(city,navy,x,y,z,3.55,2,3.55);cyl(city,ink,x,y+2,z,.08,6);
 for(let j=0;j<5;j++)box(city,0xf8cd9b,x,y-2-j*1.9,z+1.61,2,.3,.05)
}
bake(city);
function roof(g,w,h,y){
 for(let k=0;k<4;k++){
 let side=group(g,0,y,0);side.rotation.y=pi*k*.5;
 let pos=[],idx=[],N=14;
 function v(i,j){
 let a=i/N*2-1,b=j/5,f=.46+.54*b;
 return V(w*a*f,h*(1-b)**2+Math.pow(a,6)*h*.32*b,w*f)
 }
 for(let i=0;i<=N;i++)for(let j=0;j<=5;j++){
 let p=v(i,j);pos.push(...p.toArray());
 if(i<N&&j<5){let m=i*6+j;idx.push(m,m+1,m+6,m+1,m+7,m+6)}
 if(i<N&&j===5)beam(side,p,v(i+1,j),w*.014,brass,w*.014,5);
 if(i%2===0&&j<5)beam(side,p,v(i,j+1),w*.012,0x245a65,w*.012,5)
 }
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(idx);geo.computeVertexNormals();mesh(side,geo,0x153755,0,0,0)
 }
}
function shrine(p,x,y,z,s,count){
 let g=group(p,x,y,z);g.scale.setScalar(s);
 for(let i=0;i<count;i++){
 let h=i*2.4,w=3.6-i*.28;
 box(g,clay,0,h+1,0,w*1.27,2.35,w*1.27);
 for(let j=0;j<4;j++){
 let side=group(g);side.rotation.y=pi/2*j;
 box(side,ink,0,h+1.22,w*.65,w*1.3,1.4,.18);
 for(let k=-4;k<=4;k++)box(side,k%2?brass:0xf9b285,k*w*.131,h+1.2,w*.69,w*.092,1.13,.09);
 for(let k of [-1,1])box(side,clay,k*w*.59,h+1.1,w*.73,.16,2.2,.22);
 box(side,clay,0,h+.55,w*.83,1.67*w,.12,.11);
 box(side,navy,0,h+.04,w*.77,1.88*w,.23,w*.32)
 }
 roof(g,w,1.12,h+1.98)
 }
 cyl(g,brass,0,count*2.4+1,0,.09,4);for(let i=0;i<5;i++)cyl(g,navy,0,count*2.4+1+i*.28,0,.52-i*.076,.14)
}
const land=group(world);
for(let [x,z,y,s,n] of [[-16,-51,5,1.8,5],[15,-47,4,1.55,4],[48,-64,7,2.1,4],[-4,-73,4,1.33,4],[-47,-43,2,1.3,3],[6,-43,-1,.86,2]]){
 beam(land,V(x,y-60,z),V(x,y,z),s*8,slate,s*4);
 cyl(land,navy,x,y,z,s*4,.8);cyl(land,jade,x,y+.35,z,s*3.89,.29);
 shrine(land,x,y+.5,z,s,n)
}
bake(land,true);
const port=group(world);
for(let i=0;i<10;i++){
 let z=2-3.4*i;
 for(let j=-4;j<=4;j++){
 let x=j*1.86;
 box(port,j===0?0x8194a2:Math.abs(j)===2?0xbbc4c4:0x526379,x,.61,z,1.842,.68,3.379);
 for(let s of [-1,1]){box(port,ink,x+s*.78,.954,z-1.51,.084,.01,.06);
 box(port,navy,x+s*.73,.954,z-1.42,.24,.01,.017)}
 }
 for(let s of [-1,1]){
 let x=s*2.54;
 box(port,navy,x,.96,z,.28,.04,3.39);box(port,snow,x,.99,z,.11,.03,2.96);
 box(port,gold,s*3.02,.96,z,.14,.017,3.4);
 box(port,ink,s*5.21,.96,z,.6,.019,3.38);
 for(let j=0;j<12;j++)box(port,steel,s*5.21,.974,z-1.53+j*.275,.55,.022,.17);
 if(i%2===0)for(let j=0;j<6;j++)box(port,ivory,s*(.94+j*.19),.962,z,.105,.015,.47).rotation.y=-.34;
 if(i>=2)box(port,ivory,s*.39,.966,z,.137,.019,1.03).rotation.y=s*.82;
 }
}
for(let s of [-1,1]){
 for(let i=0;i<4;i++){
 let x=s*(14.65+i*.65),z=-6-i*7.6;
 let g=group(port,x,0,z);
 box(g,slate,0,-5,0,4,16,6.9);
 box(g,ivory,0,2,0,4.33,1.34,7.2);box(g,navy,0,2.78,0,4.4,.2,7.33);
 box(g,clay,-s*2.24,3.5,0,.1,.13,7.65);
 for(let j=0;j<6;j++)box(g,navy,-s*2.24,3.2,3.1-j*1.28,.1,.78,.09);
 for(let j=0;j<3;j++)box(g,slate,-s*2.24,2.02,2.4-j*2.4,.16,.35,1.69);
 for(let j of [-1,1]){
  let l=group(g,-s*2.24,4.09,j*3.12);
  cyl(l,ink,0,0,0,.057,2.81);cyl(l,clay,0,.79,0,.268,1.01);cyl(l,0xffb656,0,.79,0,.28,.82,'y',9,true);
  for(let h of [.35,1.23])cyl(l,navy,0,h,0,.34,.1)
 }
 if(i===1||i===3){
 let wall=group(g,0,1,0);box(wall,ivory,0,4.6,0,4,8.6,4);
 box(wall,navy,0,8,0,4.5,1,4.5);box(wall,clay,0,7.48,0,4.55,.14,4.55);
 box(wall,red,0,4.95,2.07,2.68,4.72,.087);box(wall,brass,0,2.98,2.16,2.48,.065,.06);
 label(world,'07',x,6,z+2.13,2.95,1.92);roof(wall,3.3,1.3,8.58);
 }
 }
 for(let j=0;j<4;j++){
 let z=-8-j*5.5,x=s*(4.55-j%2*.83),g=group(port,x,1.87,z);
 armor(g,navy,0,0,0,2.16,1.81,2.08);
 armor(g,steel,0,0,1.05,1.88,1.5,.09);
 armor(g,0x314a60,0,0,1.12,1.66,1.27,.06);
 for(let k of [-1,1]){
 box(g,ivory,k*.83,0,0,.26,1.87,2.27);box(g,orange,k*.83,.47,1.15,.26,.31,.06);
 box(g,slate,k*.74,.03,1.18,.3,.17,.14);
 }
 box(g,aqua,0,.43,1.16,.57,.054,.034,true);
 for(let k=0;k<5;k++)box(g,steel,-.32+k*.16,-.25,1.16,.088,.28,.03).rotation.z=-.34;
 }
}
bake(port,true);
const grove=group(world);
function bloom(x,y,z,k){
 let g=group(grove,x,y,z);g.scale.setScalar(k);
 let a=V(0,0,0),b=V(.46,2.2,.07);beam(g,a,b,.31,0x412632,.23);
 for(let i=0;i<10;i++){
 let angle=i*2.4,h=rand()*2.6+2,w=rand()*1.9+.75;
 let e=V(Math.cos(angle)*w,h+1.6,Math.sin(angle)*w),mid=b.clone().lerp(e,.53);mid.y-=.51;
 beam(g,b,mid,.16,0x432434,.095);beam(g,mid,e,.1,0x492739,.044);
 for(let j=0;j<27;j++){
 let v=rand(),p=mesh(g,new T.IcosahedronGeometry(1),[0xe53658,0xff5d74,0xff93a4,0xffd0c9][Math.floor(v*4)],e.x+rand()*2.18-1.09,e.y+v*.94-.46,e.z+rand()*1.86-.93);
 p.scale.set(.31+rand()*.45,.21+rand()*.27,.3+rand()*.45);p.rotation.y=rand()*pi
 }
 }
}
for(let row of [[-14.45,2,-7,1.23],[14.7,2,-8,1.12],[-14.5,2,-21,1.44],[15,2,-20,1.2],[10,-1,-36,.95],[-10,-1,-36,1.04],[20,2,-44,2.31]])bloom(...row)
bake(grove,true);
grove.children[0].material=mat.clone();grove.children[0].material.emissive.setHex(0x50091a);
const occlusion=new T.ShaderMaterial({transparent:true,depthWrite:false,
vertexShader:`varying vec3 a;void main(){a=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(a,1.);}`,
fragmentShader:`varying vec3 a;
void main(){float val=0.;
for(int i=0;i<4;i++){
 float j=float(i);
 vec2 q=abs(vec2(abs(a.x)-(4.55-mod(j,2.)*.83),a.z+8.+j*5.5))-vec2(1.07,1.08);
 float d=length(max(q,vec2(0.)));
 val+=exp(-d*2.7)*.81+exp(-d*.92)*.28;
}
val+=smoothstep(4.8,7.6,abs(a.x))*.18;
gl_FragColor=vec4(.025,.04,.09,min(.93,val));}`});
let floorShade=new T.Mesh(new T.PlaneGeometry(16,33).rotateX(-pi/2).translate(0,1.004,-14.7),occlusion);
world.add(floorShade);
const petals=group(world);
for(let i=0;i<430;i++){
 let x=rand()*13-6.5,z=-rand()*17-1;
 if(Math.abs(x)<1.8&&i%4)continue;
 let m=mesh(petals,new T.OctahedronGeometry(1),i%2?0xffb6ae:0xcc586e,x,1.015,z);
 m.scale.set(.017+rand()*.033,.004,.012+rand()*.014);m.rotation.y=rand()*pi;
}
bake(petals);

const leaves=new T.InstancedMesh(new T.OctahedronGeometry(.041),new T.MeshBasicMaterial({color:0xff9da4}),130);
const petal=new T.Object3D();world.add(leaves);leaves.frustumCulled=false;
function breeze(t){
 for(let i=0;i<130;i++){
 let phase=t*.54+i*12.048;
 petal.position.set((i*3.86+t*.85)%25-12.5,12-(i*4.213+t*.65)%12+.32*Math.sin(phase),-2-(i*1.975)%24);
 petal.rotation.set(phase*2,phase*1.86,i*2+t);petal.scale.set(1.5,.16,.85);petal.updateMatrix();leaves.setMatrixAt(i,petal.matrix)
 }
 leaves.instanceMatrix.needsUpdate=true
}


const walls=[],fort=group(world);
function wall(x,z,w,d,h,lo=.93){walls.push(new T.Box3(V(x-w/2,lo,z-d/2),V(x+w/2,h,z+d/2)))}
 for(let [x,z,w,d,h] of [[-1,-11,2.5,1.35,2.36],[1.46,-18,2.75,1.6,2.2],[0,-25,2.55,1.28,1.27],[-3.75,-3.2,1.9,1.55,1.26],[4,-3.6,1.96,1.51,1.26]]){
 wall(x,z,w,d,h+1);
 let a=group(fort,x,1+h/2,z);
 armor(a,navy,0,0,0,w,h,d);
 for(let s of [-1,1]){
 let face=group(a);if(s<0)face.rotation.y=pi;
 armor(face,steel,0,0,d/2,w*.86,h*.79,.065);
 armor(face,slate,0,0,d/2+.04,w*.72,h*.66,.031);
 for(let j of [-1,1]){
 box(face,ivory,j*w*.38,0,d/2+.062,.12,h*.74,.07);
 box(face,orange,j*w*.38,h*.2,d/2+.104,.12,.2,.02);
 box(face,trim,j*w*.135,0,d/2+.063,.069,h*.52,.017).rotation.z=j*.53
 }
 box(face,aqua,0,h*.33,d/2+.081,.52,.025,.025,true)
 }
}
for(let [z,sy] of [[MID+20.22,1],[MID-20.22,-1]]){
 wall(0,z,14.6,.38,2.3);box(fort,navy,0,1.46,z,14.6,1.63,.38);
 box(fort,orange,0,2.29,z,14.55,.085,.44);
 for(let i=-3;i<=3;i++)box(fort,steel,i*2,1.59,z,1.88,1,.45);
 for(let i of [-1,1]){
 let g=group(fort,i*5,1,z+sy*.64);
 box(g,clay,0,2.92,0,.79,6,.79);box(g,trim,0,5.25,0,.95,.25,.95);
 box(g,ink,0,1,0,.98,2,.98);
 }
 box(fort,clay,0,6.98,z+sy*.64,12.9,.58,.84);box(fort,navy,0,7.4,z+sy*.64,14,.39,1.46);
 box(fort,brass,0,7.22,z+sy*.64,13.96,.076,1.53);
}
for(let i=-2;i<3;i++)shrine(fort,i*17,-2,24+Math.abs(i)*5,1.36,3+Math.abs(i)%2);
bake(fort,true);
const ground=new T.Plane(V(0,1,0),-1),tmp=V();
function obstruction(ray){
 let range=wallRange(ray.origin.toArray(),ray.direction.toArray());
 if(ray.intersectPlane(ground,tmp))range=Math.min(range,ray.origin.distanceTo(tmp));
 return range
}
function clearPath(a,b){let d=b.clone().sub(a),length=d.length();return obstruction(new T.Ray(a,d.normalize()))>=length-.02}
const medics=[];
for(let [x,z] of [[-5.78,-16.5],[5.76,-10.7],[0,-20.4]]){
 let g=group(world,x,1.55,z);
 armor(g,navy,0,0,0,.59,.57,.37);
 for(let s of [-1,1]){
 box(g,aqua,0,0,.19*s,.32,.097,.035,true);
 box(g,aqua,0,0,.19*s,.097,.32,.035,true)
 }
 cyl(g,jade,0,-.47,0,.41,.046);bake(g);medics.push({g,next:0})
}

const gun=group(hand),body=group(gun),slide=group(gun),mag=group(gun),grip=group(gun);
const black=0x0f1622,blued=0x26364b,ti=0x677688,white=0xebe4d4,trim=0xe59b36,patina=0x006262,vivid=0x61fff3;
function panel(g,c,points,x,w,light=false){
 let shape=new T.Shape(points.map(([z,y])=>new T.Vector2(-z,y)));
 let a=mesh(g,new T.ExtrudeGeometry(shape,{depth:w,bevelEnabled:true,bevelSize:.0014,bevelThickness:.0014,bevelSegments:1}),c,x-w/2,0,0,light);a.rotation.y=pi/2;return a
}
function screw(g,x,y,z){
 cyl(g,black,x,y,z,.008,.004,'x',10);cyl(g,ti,x+Math.sign(x)*.0028,y,z,.0052,.004,'x',6);
 box(g,black,x+Math.sign(x)*.0056,y,z,.0022,.0019,.007).rotation.x=.61
}
armor(body,black,0,0,.018,.12,.136,.83);
armor(body,blued,0,.006,.02,.135,.123,.79);
armor(body,ti,0,.008,-.226,.139,.14,.34);
armor(body,black,0,0,-.4,.139,.139,.042);
armor(body,trim,0,0,-.424,.124,.124,.016);
cyl(body,ti,0,.002,-.49,.039,.139,'z',16);
cyl(body,black,0,.002,-.613,.046,.147,'z',10);
for(let i=0;i<4;i++)cyl(body,i===0?trim:blued,0,.002,-.56-i*.029,.049,.011,'z',10);
cyl(body,trim,0,.002,-.692,.043,.013,'z',10);
armor(body,white,0,-.015,.303,.156,.155,.203);
armor(body,black,0,-.015,.41,.144,.129,.03);
armor(body,trim,0,-.015,.429,.125,.108,.012);
armor(body,black,0,-.015,.441,.113,.097,.023);
armor(body,blued,0,-.082,.44,.117,.067,.16);
for(let s of [-1,1]){
 let p=s*.075;
 panel(body,white,[[-.415,.028],[-.38,.078],[-.066,.078],[.041,.005],[-.026,-.058],[-.29,-.058],[-.317,-.035],[-.389,-.035]],p,.014);
 panel(body,patina,[[-.387,.036],[-.367,.061],[-.118,.061],[-.065,.026],[-.235,.026]],p*1.12,.006);
 panel(body,trim,[[-.39,-.021],[-.172,.01],[-.018,.017],[-.147,-.014]],p*1.125,.006);
 for(let j=0;j<5;j++){
  let z=-.329+j*.041;panel(body,black,[[z,.033],[z+.011,.056],[z+.034,.056],[z+.023,.033]],p*1.18,.003)
 }
 panel(body,white,[[-.038,.077],[.268,.077],[.374,.019],[.294,-.066],[.066,-.076],[.026,-.041],[.076,.011]],p,.027);
 panel(body,black,[[.02,.063],[.252,.063],[.223,.027],[.076,.027]],p*1.226,.006);
 panel(body,trim,[[.036,.059],[.219,.059],[.184,.048],[.077,.048]],p*1.28,.003);
 panel(body,patina,[[.081,.009],[.234,.009],[.303,.047],[.386,.012],[.267,-.048],[.048,-.051]],p*1.252,.008);
 panel(body,trim,[[.037,-.054],[.207,-.03],[.343,.015],[.292,-.022],[.252,-.035],[.27,-.038],[.212,-.059]],p*1.34,.003);
 for(let j=0;j<4;j++){
 let z=.098+j*.023;panel(body,vivid,[[z,-.018],[z+.008,-.002],[z+.019,-.002],[z+.01,-.018]],p*1.36,.003,true)
 }
 for(let [z,y] of [[.28,.04],[.054,.019],[-.041,.045],[-.368,.013]])screw(body,z>0?s*.094:s*.085,y,z);
 box(body,blued,s*.054,.14,.088,.012,.094,.073).rotation.z=s*.105;
 box(body,trim,s*.054,.141,.126,.012,.074,.005).rotation.z=s*.105;
 box(body,black,s*.052,.139,.13,.011,.066,.009).rotation.z=s*.105;
 box(body,vivid,s*.055,.115,.136,.005,.013,.004,true);
 box(body,black,s*.043,.191,.088,.015,.034,.073).rotation.z=s*.65;
 cyl(body,blued,s*.072,.104,.082,.021,.025,'x',12);
 cyl(body,trim,s*.086,.104,.082,.014,.005,'x',12);
}
box(body,black,0,.204,.088,.073,.013,.073);box(body,white,0,.211,.088,.074,.006,.069);
box(body,vivid,0,.204,.126,.036,.003,.004,true);
armor(body,black,0,.087,.09,.142,.037,.153);
for(let i=0;i<15;i++)box(body,black,0,.086,-.382+i*.025,.072,.014,.015);
armor(body,black,0,.098,-.369,.021,.047,.026);
box(body,aqua,0,.112,-.355,.008,.014,.006,true);
box(slide,black,0,.075,.263,.091,.018,.187);
for(let i=0;i<8;i++)box(slide,i==6?trim:blued,0,.087,.177+i*.023,.09,.017,.013);
armor(slide,patina,0,.058,.377,.116,.051,.058);
box(slide,vivid,0,.062,.409,.046,.004,.003,true);
cyl(slide,black,-.095,.032,.161,.012,.064,'x');cyl(slide,trim,-.129,.032,.161,.017,.012,'x');cyl(slide,black,-.136,.032,.161,.012,.004,'x',8);
cyl(slide,ti,-.139,.032,.161,.006,.004,'x',6);
armor(mag,black,0,-.15,.059,.102,.226,.131);
for(let i=0;i<4;i++)box(mag,blued,-.052,-.164,.016+i*.028,.009,.141,.011);
armor(mag,trim,0,-.261,.06,.115,.013,.137);
armor(mag,patina,0,-.282,.06,.121,.028,.14);
mag.rotation.x=-.16;
// Support sleeve, articulated glove and wrist.
beam(grip,V(-.37,-.47,.33),V(-.123,-.147,-.166),.132,blued,.091,12);
beam(grip,V(-.194,-.239,-.04),V(-.139,-.187,-.111),.115,black,.107,12);
beam(grip,V(-.163,-.208,-.079),V(-.155,-.199,-.091),.113,trim,.113,12);
function palm(x,y,z,a,b,d,color=black){let m=mesh(grip,new T.SphereGeometry(1,12,8),color,x,y,z);m.scale.set(a,b,d);return m}
palm(-.065,-.1,-.179,.079,.071,.112);
palm(-.106,-.056,-.171,.036,.038,.074,blued).rotation.x=.89;
beam(grip,V(-.126,-.088,-.14),V(-.125,-.04,-.19),.016,ti,.013,8);
beam(grip,V(-.14,-.117,-.137),V(-.14,-.092,-.169),.009,patina,.009,8);

beam(grip,V(-.106,-.086,-.133),V(-.102,-.014,-.201),.033,black,.027,10);
palm(-.098,-.01,-.207,.028,.027,.043).rotation.x=.16;
palm(-.106,-.016,-.206,.024,.024,.031,blued);
for(let j=0;j<4;j++){
 let z=-.265+j*.046;beam(grip,V(-.077,-.113,z),V(.067,-.082,z),.026,black,.023,10);palm(.062,-.071,z,.026,.037,.023,blued)
}
const metalMat=mat.clone();metalMat.flatShading=false;metalMat.metalness=.4;metalMat.roughness=.43;
for(let a of [body,slide,mag,grip]){bake(a);a.children[0].material=metalMat}
const rim=new T.DirectionalLight(0xa0ffff,2.3);rim.position.set(-2,3,4);hand.add(rim);
const glass=new T.Mesh(new T.PlaneGeometry(.095,.093),new T.MeshBasicMaterial({color:0x00aed1,transparent:true,opacity:.18}));glass.position.set(0,.15,.09);gun.add(glass);
const sight=new T.Mesh(new T.RingGeometry(.012,.0136,40),new T.MeshBasicMaterial({color:aqua}));sight.position.set(0,.147,.092);gun.add(sight);
const dot=new T.Mesh(new T.CircleGeometry(.0024,12),sight.material);dot.position.set(0,.147,.093);gun.add(dot);
const screen=label(gun,'12',0,-.008,.455,.078,.05,'#75fff3');

const muzzle=new T.Object3D();muzzle.position.z=-.704;gun.add(muzzle);
const casing=group(hand);cyl(casing,trim,0,0,0,.009,.036,'y',10);cyl(casing,brass,0,-.018,0,.01,.003,'y',10);bake(casing);casing.visible=false;
let cases=[];
function eject(){
 let o=casing.clone();o.visible=true;hand.add(o);wep.model.localToWorld(o.position.set(.056,.085,.14));
 cases.push({o,v:V(.83+rand()*.45,.82+rand()*.31,.24+rand()*.55),age:0})
}


function drone(type){
const g=new T.Group(),hull=group(g),boss=type===2,c=type===1?gold:red;
armor(hull,ink,0,0,0,1.55,1.35,1.36,.31);
armor(hull,c,0,.04,.12,1.68,1.22,1.31,.29);
armor(hull,slate,0,.01,.78,1.3,1.08,.19,.29);
cyl(hull,ink,0,0,.935,.61,.25,'z',10);
cyl(hull,snow,0,0,1.066,.484,.04,'z',12);
cyl(hull,red,0,0,1.11,.413,.07,'z',16,true);
cyl(hull,0xff8c16,0,0,1.155,.308,.05,'z',16,true);
cyl(hull,0xfff8bd,0,0,1.19,.225,.038,'z',16,true);
armor(hull,c,0,.574,.5,1.36,.31,.95);
box(hull,snow,0,.743,.5,.24,.018,.91);
for(let s of [-1,1]){
 const pod=group(hull,s*1.19,.15,0);pod.rotation.z=s*.3;
 armor(pod,ink,0,0,0,.94,.89,1.41);
 armor(pod,c,0,.11,0,.99,.84,1.51);
 armor(pod,snow,0,.105,.5,1.01,.86,.165);
 armor(pod,ink,0,.09,.782,.81,.66,.063);
 for(let i=0;i<3;i++)box(pod,i==1?orange:steel,0,-.084+i*.164,.824,.55,.065,.04,i==1);
 box(pod,slate,0,-.49,.09,.64,.25,1);
 cyl(pod,ink,0,-.69,.17,.296,.25);
 cyl(pod,aqua,0,-.84,.17,.215,.08,'y',12,true);
 armor(pod,c,s*.46,.61,-.27,.18,1,.69).rotation.z=-s*.19;
 box(pod,snow,s*.46,.86,-.27,.21,.12,.715).rotation.z=-s*.19;
 if(type){
 let shield=group(hull,s*.68,-.45,.88);shield.rotation.z=-s*.3;
 armor(shield,ink,0,0,0,.55,1.04,.38);
 armor(shield,c,0,0,.2,.45,.98,.17);
 box(shield,snow,0,-.13,.291,.36,.087,.02);
 }
 if(boss){
 let wing=group(hull,s*1.9,0,0);wing.rotation.z=-s*.25;
 armor(wing,ink,0,0,0,.58,2,1);
 armor(wing,snow,0,.35,.15,.61,1.11,1.15);
 for(let i=0;i<3;i++){cyl(wing,ink,0,.1+i*.29,.78,.132,.22,'z');cyl(wing,red,0,.1+i*.29,.908,.09,.04,'z',8,true)}
 cyl(wing,slate,0,-.43,.42,.225,1.4,'z');cyl(wing,ink,0,-.43,1.19,.183,.15,'z');cyl(wing,orange,0,-.43,1.28,.113,.05,'z',12,true);
 }
}
for(let s of [-1,1]){
 let w=group(hull,1.33*s,.24,-.19);w.rotation.z=s*.35;
 armor(w,ink,.33*s,.13,0,.78,.21,1.04);
 for(let i=0;i<3;i++){
  let f=group(w,s*(.43+i*.115),.31-i*.245,.01);
  f.rotation.z=s*(.57-i*.12);
  armor(f,i===1?white:c,0,0,0,.66,.135,.73);
  box(f,trim,s*.24,0,.37,.07,.13,.04)
 }
 let jet=group(hull,s*1.21,-.51,.16);
 for(let i=0;i<4;i++)cyl(jet,steel,0,-i*.062,0,.348-i*.008,.032);
 for(let i=0;i<3;i++)box(hull,black,s*.68,.23-i*.17,.887,.105,.088,.104);
 if(boss){let fin=group(hull,2.11*s,.84,-.02);fin.rotation.z=-s*.51;
 armor(fin,navy,0,.45,0,.372,1.66,.81);armor(fin,c,0,.57,.05,.26,1.26,.85);
 box(fin,aqua,0,.72,.49,.062,.56,.04,true)}
}
for(let i=0;i<12;i++){
 let a=i*pi/6;box(hull,trim,Math.sin(a)*.533,Math.cos(a)*.533,1.067,.048,.09,.033).rotation.z=-a
}
bake(hull);return g}

const shards=[];
const hot=new T.PointLight(0xff812b,0,1.25,2);hand.add(hot);
const blast=new T.PointLight(0xff6212,0,12,2);world.add(blast);
const sparkGeo=new T.OctahedronGeometry(1);
const scraps=[0xffad31,0xff5b16,0x162136,0x535975].map(color=>new T.MeshBasicMaterial({color}));
function shatter(e){
blast.position.copy(e.obj.position);blast.position.z+=1;blast.intensity=120;
for(let i=0;i<16;i++){
let a=rand()*6.28,v=1+rand()*4.2,m=new T.Mesh(sparkGeo,scraps[i%4]);
m.position.copy(e.obj.position);m.scale.set(.025+rand()*.085,.035+rand()*.08,.06+rand()*.14);
world.add(m);shards.push({m,v:V(Math.sin(a)*v,Math.cos(a)*v,rand()*6),life:.42+rand()*.54})
}}
function debris(dt){
blast.intensity*=Math.exp(-dt*10);hot.intensity=kick*.37;hot.position.copy(currentMuzzle().getWorldPosition(V()));hot.position.y+=.075;
for(let i=shards.length-1;i>=0;i--){
let a=shards[i];a.life-=dt;a.v.y-=dt*9.8;a.m.position.addScaledVector(a.v,dt);a.m.rotation.x+=dt*11;a.m.rotation.z+=dt*9;
if(a.life<.22)a.m.scale.multiplyScalar(Math.exp(-dt*14));
if(a.life<0){world.remove(a.m);shards.splice(i,1)}
}}
const models=[0,1,2].map(drone);
const guns=[
 {name:'白隼',code:'VX-24',type:'突击步枪',cap:24,rate:.105,power:38,scatter:.005,reload:1.39,fov:48,kick:.014,reach:25,desc:'均衡全自动'},
 {name:'赤狐',code:'MX-32',type:'冲锋枪',cap:32,rate:.065,power:23,scatter:.013,reload:1.08,fov:57,kick:.009,reach:13,desc:'近距速射'},
 {name:'雷鸣',code:'SG-08',type:'霰弹枪',cap:8,rate:.64,power:20,scatter:.089,reload:1.68,fov:55,kick:.062,reach:9,desc:'十弹丸齐射'},
 {name:'极夜',code:'SR-05',type:'狙击步枪',cap:5,rate:.9,power:210,scatter:.014,reload:1.97,fov:19,kick:.085,reach:90,desc:'高倍精瞄'}
];
guns[0].model=gun;guns[0].muzzle=muzzle;guns[0].bolt=slide;guns[0].mag=mag;guns[0].grip=grip;
for(let i=1;i<=3;i++){
 const smg=i===1,pump=i===2,long=i===3,c=[0,0xeb3831,0xffae18,0x6344ae][i],led=[0,0xff7147,0xffda6b,0x79ddff][i];
 const g=group(hand),b=group(g),bolt=group(g),clip=group(g),end=new T.Object3D(),support=grip.clone();
 g.add(support);g.add(end);
 let nose=smg?-.432:pump?-.844:-1.11;
 end.position.z=nose;
 armor(b,black,0,-.012,.087,.124,.135,.76);
 armor(b,blued,0,.014,.204,.151,.119,.468);
 armor(b,c,0,.013,.389,.164,.127,.094);
 armor(b,black,0,.011,.455,.138,.111,.048);
 armor(b,ti,0,-.062,.409,.141,.058,.199);
 box(b,led,0,.016,.481,.078,.009,.005,true);
 let length=smg?.284:pump?.394:.51;
 armor(b,c,0,.002,-length/2,.147,.148,length);
 armor(b,black,0,0,-length,.162,.158,.051);
 for(let s of [-1,1]){
 panel(b,long?white:c,[[-.014,.066],[.283,.068],[.344,.034],[.283,-.023],[.094,-.05],[-.027,-.02]],s*.082,.012);
 panel(b,black,[[.024,.048],[.264,.05],[.222,.014],[.068,.011]],s*.092,.005);
 for(let j=0;j<5;j++){
  let z=.081+j*.028;
  panel(b,led,[[z,.018],[z+.009,.04],[z+.022,.04],[z+.014,.018]],s*.097,.002,true)
 }
 for(let j=0;j<6;j++)box(b,black,s*.075,.023,-.047-j*length*.13,.014,.049,.018).rotation.x=-.38;
 for(let j of [.012,.282])screw(b,s*.094,.006,j);
 }
 for(let j=0;j<10;j++)box(b,black,0,.088,-.024-j*.026,.07,.016,.016);
 for(let j=0;j<7;j++)box(b,ti,0,.083,.211+j*.025,.088,.018,.014);
 cyl(b,black,0,0,(nose-length)*.5,.04,-nose-length,'z',16);
 cyl(b,smg?ti:black,0,0,nose+.083,smg?.067:.054,.16,'z',12);
 for(let j=0;j<4;j++)cyl(b,j===1?c:blued,0,0,nose+.022+j*.034,smg?.069:.057,.012,'z',12);
 if(pump){
  cyl(b,ti,0,-.079,-.528,.032,.46,'z');
  for(let j=0;j<6;j++){cyl(b,red,-.095,-.018,.074+j*.047,.022,.104,'y');cyl(b,brass,-.095,.041,.074+j*.047,.022,.018)}
  armor(bolt,black,0,-.043,-.288,.167,.113,.252);
  for(let j=0;j<7;j++)box(bolt,ti,0,-.045,-.372+j*.029,.174,.062,.011)
 }else{
  armor(bolt,black,0,.015,.176,.199,.032,.121);
  box(bolt,ti,-.116,.015,.194,.063,.032,.029)
 }
 armor(clip,black,0,-.136,.038,.101,smg?.36:.248,.145);
 armor(clip,c,0,smg?-.314:-.244,.038,.116,.038,.157);
 for(let j=0;j<4;j++)box(clip,ti,-.052,-.14,.002+j*.024,.008,.153,.008);
 if(long){
  guns[i].lenses=buildLenses(g)
 }else{
  for(let s of [-1,1])box(b,black,s*.057,.14,.076,.011,.123,.044).rotation.z=s*.085;
  box(b,black,0,.202,.076,.121,.011,.044);box(b,c,0,.208,.076,.1,.008,.042);
  box(b,ti,0,.086,.076,.131,.023,.077);
  cyl(b,led,0,.147,.096,.0036,.004,'z',10,true);
  if(smg)box(b,led,0,.144,.095,.032,.002,.003,true)
 }
 for(let o of [b,clip,bolt]){bake(o);o.children[0].material=metalMat}
 Object.assign(guns[i],{model:g,muzzle:end,bolt,mag:clip,grip:support})
}
for(let i=0;i<4;i++){
 let w=guns[i],parts=group(w.model),color=[trim,red,gold,0x8264bb][i];
 let len=[.82,.68,.77,.9][i];
 panel(parts,blued,[[.37,-.044],[.38,.028],[len,.011],[len,-.181],[len-.07,-.17],[len-.113,-.079],[.5,-.05]],0,.105);
 panel(parts,i===0?white:color,[[.434,.021],[len-.03,.028],[len-.03,-.034],[.496,-.026]],0,.126);
 armor(parts,black,0,-.078,len,.143,.239,.046);
 for(let j=0;j<7;j++)box(parts,ti,0,-.166+j*.026,len+.025,.132,.01,.008);
 panel(parts,black,[[.21,-.055],[.314,-.055],[.397,-.274],[.297,-.274]],0,.087);
 for(let j=0;j<5;j++)box(parts,blued,0,-.13-j*.026,.291+j*.01,.095,.014,.088).rotation.x=-.16;
 box(parts,color,0,-.268,.343,.1,.019,.109);
 box(parts,black,0,-.171,.181,.046,.023,.19);
 box(parts,black,0,-.122,.103,.042,.103,.021).rotation.x=.26;
 box(parts,ti,0,-.106,.197,.025,.067,.017).rotation.x=.37;
 bake(parts);parts.children[0].material=metalMat;
}
let displayCount=-1;
function display(){
 let n=guns[0].left??24;if(n===displayCount)return;displayCount=n;
 let tex=screen.material.map,q=tex.image.getContext('2d');
 q.clearRect(0,0,512,160);q.fillStyle=n>4?'#70ffed':'#ff7948';q.fillText(String(n).padStart(2,'0'),256,136);tex.needsUpdate=true
}
let slot=0,wep=guns[0],swap=0,reload=0,kick=0,ads=0,heat=0,inspect=0,flash=0,held=false,aiming=false,scoped=false,walking=0,bob=0,sprint=0,lean=0,fall=0,tilt=0,yawKick=0,mix;
function currentMuzzle(){return wep.muzzle}
let tuck=0;
const sightline=V(),hipOrigin=[0,0,0],hipDir=[0,0,0];
function nearWall(dt){
 // The viewmodel has a separate projection. Move it out of the sight line
 // near cover, without changing hits, recoil, weapon timing or the camera.
 if(state==='menu'||slot>=4||inspect){tuck=0;return 0}
 const distance=[1.29,1.06,1.49,1.77][slot];
 const d=sightline.set(.053,-.074,-1).normalize().applyQuaternion(cam.quaternion);
 const reach=wallRange(cam.position.toArray(hipOrigin),d.toArray(hipDir),distance);
 const goal=clamp((distance-reach)/(distance-.29));
 tuck=dampTo(tuck,goal,goal>tuck?25:14,dt);
 return tuck*(1-ads)**2
}
function select(i,fast=false){
 if(i===slot&&!fast)return;
 if(i!==slot){previousGun=slot;held=false}
 aiming=false;$('adsBtn').classList.remove('lit');
 for(const m of leftSleeves)m.visible=false;
 slot=i;wep=guns[i];tuck=0;zoomScale=1;livePower=OPTICS[optic].power;syncOptic();guns.forEach((w,n)=>w.model.visible=i===n);
 cycle=brake=fireBuffer=swingTime=0;swap=fast?0:[.268,.202,.312,.354,.235,.235][i];reload=ads=heat=inspect=0;scoped=false;kick=flash=0;
 if(!fast&&slot>=4)sample('blade',.7,slot===5?.73:[.86,1.17,.96][bladeId]);
 else if(!fast){sample("lock",.22,1.08+.08*slot,.08);layer(2800,400,.14,.22,0);layer(1850,670,.11,.19,.17)}
 document.querySelectorAll('.slot').forEach((el,n)=>el.classList.toggle('on',n===i));
 if(slot>=4){
  $('name').textContent=wep.name+'　'+wep.type;$('code').textContent=wep.code+'   /   MELEE';
  $('kind').textContent=touchMode?'点检视翻转刀身':'F 检视　左键挥击'
 }else {$('name').textContent=wep.name+'　'+wep.type;$('code').textContent=wep.code+'   /   '+wep.cap+' RDS';$('kind').textContent=wep.desc+'　'+Math.round(60/wep.rate)+' 发 / 分'}
 $('adsBtn').textContent=slot>=4?'检视':'瞄准';$('fireBtn').textContent=slot>=4?'挥击':'开火'
}
function rack(){
 if(reload>0||swap>0||wep.left>=wep.cap)return;
 reload=wep.reload;inspect=0;sample("lock",.31,.83+.1*slot);layer(2400,560,.16,.22,0);layer(1750,330,.17,.2,.16)
}
function pose(dt){
 display();
 if(slot>=4){if(slot===5)poseRain();else poseKnife();tickCasings(dt);return}
 let g=wep.model,menu=state==='menu';
 let t=age,phase=reload>0?1-reload/wep.reload:0,m=Math.sin(phase*pi)**.74,draw=swap/[.268,.202,.312,.354][slot],look=Math.sin(pi*inspect/1.55)**.85;
 let pump=slot<2?0:Math.sin(Math.PI*clamp((cycle-.08)*2.4))**2;
 let pullout=clamp((phase-.19)*5.4)*clamp((.65-phase)*7);
 wep.mag.position.set(-pullout*.038,-.43*pullout,.05*pullout);
 wep.grip.position.set(-pullout*.093,-.24*pullout,.24*pullout+(slot===2?pump*.17:0));
 wep.bolt.position.z=kick*.062+pump*.165+clamp(1-Math.abs(phase-.8)*13)*.079;
 let wave=Math.sin(bob),step=Math.cos(bob*2),sway=swayAmount*(1-ads)*(directional.steady?.3:1);
 let x=(.235+wave*.016*sway-lean*.012-.052*m-.176*look)*(1-ads);
 let y=T.MathUtils.lerp(-.345+step*.011*sway+.003*Math.sin(t*2.1)-.067*m-draw*.47+.065*look-.049*sprint-fall,-.147,ads);
 let z=-.918+.056*kick-.055*m-.083*look+.102*ads;
 let rock=(1-.87*ads);
 x+=swingX*.013*rock+(slot===3?.042:0)*(1-ads);
 y+=swingY*.013*rock-.032*pump*rock-brake*.016-(slot===3?.06:slot===2?.024:0)*(1-ads);
 z+=kick*(slot>1?.085:.026);
 const protect=ads>.94?0:nearWall(dt);
 x+=.035*protect;y+=.047*protect;z+=.126*protect;
 g.position.set(x,y,z);
 g.rotation.set((.242-(slot===3?.04:0)-m*.12-.16*look-.24*draw-.16*sprint)*(1-ads)-protect*.37+kick*(slot>1?.096:.047)+swingY*.022*rock,
 (.246-(slot===3?.038:0)+swingX*.022+.25*m+.85*look+.28*sprint)*(1-ads)+.424*protect,
 (-.079+1.12*m-.34*look+.61*draw+.21*sprint-.048*lean-.046*pump)*(1-ads)+.29*protect,'YXZ');
 if(menu){
  g.position.set(.353,-.016,-1.56+.036*Math.sin(t));g.rotation.set(.185+.026*Math.sin(t),1.49+Math.sin(t*.54)*.19,-.14+.09*Math.sin(t*.85),'YXZ');
  g.scale.setScalar(Math.min(.855,A*.482)*(slot===3?.863:1));wep.grip.visible=false
 }else{g.scale.setScalar(1);wep.grip.visible=true}
 scoped=slot===3&&ads>.87;
 g.visible=!scoped;
 tickCasings(dt)
}
function tickCasings(dt){
 for(let i=cases.length-1;i>=0;i--){
 let e=cases[i];e.age+=dt;e.v.y-=dt*5.4;e.o.position.addScaledVector(e.v,dt);e.o.rotation.set(e.age*17,e.age*7,e.age*23);
 if(e.age>.88){hand.remove(e.o);cases.splice(i,1)}
 }
}

let state='menu',age=0,left=60,score=0,kills=0,deaths=0,hits=0,shots=0,combo=0,top=0,hero=100,serial=0,next=0,bossSpawn=false,revive=0,pain=0,marker=0,perfect=false,banner='',bannerEnd=0,streak=0,stepTime=0;
let yaw=0,pitch=0,lift=0,vy=0,crouch=0,zoomScale=1;
let keys=new Set(),pos=V(),vel=V(),enemies=[],bolts=[],events=[],caster=new T.Raycaster();
function notify(text,d=1.55){banner=text;bannerEnd=age+d}
let landing=0,swayAmount=0,stairOffset=0;
function resetPosition(){
 runner=null;
 clearDash();
 stairOffset=landing=swayAmount=shortJump=cycle=brake=fireBuffer=swingX=swingY=0;
 pos.set(0,2.72,-1);vel.set(0,0,0);yaw=pitch=tilt=yawKick=lift=vy=crouch=sprint=lean=fall=walking=bob=0
}
function clearWorld(){
 for(let a of enemies)world.remove(a.obj);
 for(let a of shards)world.remove(a.m);
 for(let a of cases)hand.remove(a.o);
 enemies.length=shards.length=cases.length=bolts.length=events.length=0;
 for(let p of medics)p.next=0
}
function reset(){
 selectArena(0);clearWorld();resetPosition();left=60;age=score=kills=deaths=hits=shots=combo=top=serial=revive=pain=marker=streak=stepTime=0;bossSpawn=false;hero=100;
 for(let w of guns){w.left=w.cap;w.cd=0}
 select(slot,true);next=2.6;
 for(let i=0;i<4;i++)spawn();
 notify('击穿橙色核心　绿色补给恢复生命',2.4)
}
function move(dt){
 let speed=slot===4?5.61:slot===5?5.36:5.25;
 let side=+keys.has('KeyD')-keys.has('KeyA'),fwd=+keys.has('KeyW')-keys.has('KeyS');
 if(horizontal||vertical){side=horizontal;fwd=vertical}
 let low=keys.has('KeyC')||keys.has('ControlLeft')||keys.has('ControlRight');
 let running=(keys.has('ShiftLeft')||keys.has('ShiftRight'))&&fwd>0&&!low&&!held&&!aiming&&!reload;
 const previousCrouch=crouch;
 crouch+=(Number(low)-crouch)*(1-Math.exp(-14*dt));
 if(currentMap===SCHOOL&&runner&&crouch<previousCrouch){
  const head=runner.y+2.036-previousCrouch*.59;
  crouch=Math.max(crouch,Math.min(previousCrouch,(runner.y+2.036-houseCeiling(runner.x,runner.z,head,.31))/.59))
 }
 speed*=running?1.59:1-.47*crouch-.35*ads;
 if(runner?.explore&&running){
  // Preserve horizontal momentum when leaving the promenade without giving an air boost.
  if(runner.ground&&runner.y<1.13&&!buildingAt(pos.x,pos.z,2))speed*=1.67;
  else if(!runner.ground)speed=clamp(vel.length(),speed,speed*1.67)
 }
 if(currentMap===SCHOOL&&runner?.ground&&runner.y<1.1&&floorKind(pos.x,pos.z)===1)speed*=.77;
 const target=V(side,0,-fwd).clampLength(0,1).multiplyScalar(speed).applyAxisAngle(V(0,1,0),yaw);
 if(vel.length()>4.5&&!fwd&&!side&&lift<.01)brake=1;
 const count=Math.max(1,Math.ceil(dt*120)),h=dt/count;
 let travelled=0;
 if(!runner)runner=lakeBody(pos.x,pos.z,pos.y-1.72+crouch*.59,currentMap);
 for(let i=0;i<count;i++){
   const jump=shortJump>age-dt+i*h&&shortJump>0,burst=consumeDash(h);
   const response=!runner.ground||jump?6.4:target.dot(vel)<=0?32:22;
   const amount=-Math.expm1(-h*response);
   const delta=(axis)=>{
    const diff=target[axis]-vel[axis];
    vel[axis]+=diff*amount;
    return burst?directional.step[axis]*burst:target[axis]*h-diff*amount/response;
   };
   const x=runner.x,z=runner.z,oldFeet=runner.y,was=runner.ground;
   const blocked=advanceBody(runner,delta('x'),delta('z'),h,crouch,jump);
   // Ease discrete stair treads on the camera. Never shift the authoritative pose.
   if(currentMap===SCHOOL){
    if(was&&runner.ground)stairOffset+=oldFeet-runner.y;
    stairOffset=clamp(stairOffset*Math.exp(-19*h),-.225,.127)
   }
   if(runner.contact){
    const c=Math.cos(runner.wallYaw),s=Math.sin(runner.wallYaw);
    const u=runner.contact&1?0:vel.x*c-vel.z*s,v=runner.contact&2?0:vel.x*s+vel.z*c;
    vel.x=u*c+v*s;vel.z=-u*s+v*c
   }
   if(net&&currentMap===SCHOOL&&was!==runner.ground)net.nextSync=0;
   if(blocked&1)vel.x=0;
   if(blocked&2)vel.z=0;
   if(runner.jumped){shortJump=0;sample('foot2',.13,1.32)}
   if(runner.launched){
    shortJump=0;vel.z=-runner.sign*8.22;sample('swish',.5,.91);sample('foot3',.27,1.13);
    if(net)net.nextSync=0
   }
   if(runner.landed>3){
    landing=directional.steady?.51:Math.min(3.32,runner.landed*.35);
    sample('foot3',.33,.72);
    if(net)net.nextSync=0
   }
   if(!burst&&was&&runner.ground)travelled+=Math.hypot(runner.x-x,runner.z-z);
   lift=runner.air;vy=runner.vy;
   pos.x=runner.x;pos.z=runner.z;
   const decay=Math.exp(-17*h);
   fall=(fall+landing*h)*decay;landing*=decay;
 }
 walking=clamp(vel.length()/5.25,0,1.42);
 sprint=dampTo(sprint,Number(running&&walking>.25),12,dt);
 const strafe=(vel.x*Math.cos(yaw)-vel.z*Math.sin(yaw))/speed;
 lean=dampTo(lean,clamp(strafe,-1,1),11,dt);
 const footSpeed=dt?travelled/(dt*5.25):0;
 swayAmount=dampTo(swayAmount,Math.min(footSpeed,1.42),18,dt);
 bob+=travelled*(1.86+.16*crouch);
 if(footSpeed>.26&&lift===0&&age>=stepTime){
  stepSound(null,footSpeed,crouch);stepTime=age+.345/footSpeed
 }
 const shake=directional.steady?.002:.014;
 pos.y=(runner.y+1.72)-crouch*.59+Math.cos(bob*2)*shake*swayAmount*(1-ads)-fall;
 if(activeRound()||race)return;
 for(let p of medics){
 p.g.visible=age>=p.next;p.g.rotation.y=age*1.8;
 if(p.g.visible&&hero<100&&Math.hypot(pos.x-p.g.position.x,pos.z-p.g.position.z)<1.11){
  hero=Math.min(hero+45,100);p.next=age+13;p.g.visible=false;tone(530,1080,.21);notify('补给成功　生命恢复',1)
 }
 }
}
function view(){
 cam.position.copy(pos);
 if(currentMap===SCHOOL)cam.position.y+=stairOffset*(1-ads);
 cam.rotation.set(clamp(pitch+tilt,-1.5,1.5),yaw+yawKick,directional.steady?0:-lean*.017,'YXZ');
 const shake=directional.steady?0:sprint*4+dashEnergy()*5+(runner?.flight>0?Math.sin(runner.flight*3.062)*5.1:0);
 const normal=76+shake*(1-ads);
 if(slot===3){
  // Blend in log magnification so switching to the long lens never pans the centre.
  zoomScale=livePower**(-ads);
  cam.fov=fovAt(1/zoomScale)+shake*(1-ads)
 }else{
  cam.fov=normal+(wep.fov-76)*ads;
  zoomScale=aimScale(76+(wep.fov-76)*ads)
 }
 // Even the farthest corner of the near plane must stay inside the body.
 // This matters beside a thin wall on ultrawide and landscape displays.
 const tangent=Math.tan(cam.fov*pi/360);
 cam.near=Math.min(.15,.218/Math.hypot(1,tangent,tangent*cam.aspect));
 cam.updateProjectionMatrix();cam.updateMatrixWorld();
 cam.userData.sky.position.copy(cam.position)
}
const stations=[[0,3.59,-10],[-4.4,4.1,-13.4],[4.2,3.86,-9],[1.85,5.1,-19],[-4,4.8,-21.7],[5.12,4.14,-24],[-1,4.2,-25],[-5,4.08,-6],[4.3,4.22,-4.6],[.8,4.8,-14.7]];
function spawn(boss=false){
 const id=serial++;
 let point=stations[id%stations.length];
 if(!boss){
 for(let j=0;j<stations.length;j++){
 let a=stations[(id+j)%stations.length];
 if(Math.hypot(a[0]-pos.x,a[2]-pos.z)>5&&!enemies.some(e=>Math.hypot(a[0]-e.base.x,a[2]-e.base.z)<2.5)){point=a;break}
 }
 }else point=[0,5.65,pos.z<-15?-8:-20];
 const type=boss?2:id%4===3?1:0,max=[72,145,1000][type],obj=models[type].clone();
 let enemy={obj,type,base:V(...point),hp:max,max,id,age:0,due:age+(boss?2.2:3.3+id%4*.53),warned:false,flash:0,local:V(),core:V(),scale:boss?1.36:type?.69:.54};
 world.add(obj);obj.position.copy(enemy.base);enemies.push(enemy)
}
function enemyStep(e,dt){
 e.age+=dt;e.flash=Math.max(0,e.flash-dt*6);
 let m=e.obj,boss=e.type===2,t=e.age+e.id*3.77;
 m.position.copy(e.base);m.position.x+=Math.sin(t*(boss?.86:1.2))*(boss?2.22:1);
 m.position.y+=Math.sin(t*1.7)*.36+e.flash*.086;m.position.z+=Math.cos(t*.8)*.98;
 m.lookAt(pos);m.rotateZ(.13*Math.cos(t*1.24));m.scale.setScalar(e.scale*clamp(e.age*3,.01,1));
 m.updateMatrixWorld();e.core=m.localToWorld(V(0,0,1.19));e.visible=clearPath(e.core,pos);
 if(revive>0)return;
 if(age>e.due-.86&&!e.warned&&e.visible){
 e.warned=true;e.target=pos.clone();tone(870,990,.087,.027)
 }
 if(age>=e.due){
 if(e.warned){
 let dir=e.target.clone().sub(e.core),dist=dir.length();dir.normalize();
 const range=obstruction(new T.Ray(e.core,dir));
 bolts.push({from:e.core.clone(),to:e.core.clone().addScaledVector(dir,Math.min(range,dist+3)),t:0});
 if(range>=dist-.05&&pos.distanceTo(e.target)<(boss?1.38:.83)&&clearPath(e.core,pos)){
 hero=Math.max(0,hero-[11,16,23][e.type]);pain=1;combo=0;layer(326,75,.26,.56,0);tone(118,42,.2,.13);
 if(hero===0){
  deaths++;revive=1.8;held=false;setAim(false);score=Math.max(0,score-180);notify('护甲击穿　重新部署  −180',1.8)
 }
 }
 }
 e.warned=false;e.due=age+(boss?2.05:3.4+e.id%3*.56)
 }
}
function makeRay(dx,dy){
 const direction=V(dx,dy,-1).normalize().applyQuaternion(cam.quaternion);
 caster.set(cam.position,direction);caster.far=Math.min(obstruction(caster.ray),slot>=4?wep.reach:120);
 let best=null;
 for(let e of enemies){
 if(e.age<.07)continue;
 let contact=caster.intersectObject(e.obj,true)[0];
 if(!contact||contact.distance>=caster.far)continue;
 caster.far=contact.distance;
 let v=e.obj.worldToLocal(contact.point.clone());
 best={e,critical:Math.hypot(v.x,v.y)<.46&&v.z>.93,range:contact.distance}
 }
 return {hit:best,point:caster.ray.at(caster.far,V())}
}
function shoot(){
 if(activeRound())return duelShoot();
 if(state!=='play'||reload>0||swap>0||wep.cd>0||wep.left===0||revive>0)return;
 spendRound();
 let count=slot===2?10:1,damage=new Map(),crit=false;
 let spread=dispersion();
 for(let i=0;i<count;i++){
 let a=rand()*2*pi,r=Math.sqrt(rand())*spread;
 let {hit,point}=makeRay(Math.cos(a)*r,Math.sin(a)*r);
 if(hit){
  let {e,critical,range}=hit;
  crit||=critical;
  damage.set(e,(damage.get(e)||0)+wep.power*(critical?2.38:1)*clamp(wep.reach/range,.36,1))
 }
 if(slot<4&&i<3)events.push({kind:'shot',p:point,t:0})
 }
 if(damage.size){
 hits++;combo++;top=Math.max(top,combo);marker=.18;perfect=crit;
 let dead=false;
 for(let [e,d] of damage){
 e.hp-=d;e.flash=1;
 let value=e.hp<=0?([120,230,1500][e.type]+Math.min(combo,10)*10+(crit?60:0)):0;
 events.push({kind:'hit',p:e.core.clone(),value:value?'+'+value:Math.round(d),crit,kill:value>0,t:0});
 if(value){score+=value;dead=true;kills++;streak=.68;shatter(e);world.remove(e.obj);enemies.splice(enemies.indexOf(e),1);
 if(e.type===2)notify('旗舰击破　+1500',1.8);else if(combo%5===0)notify('连续命中 × '+combo,1)}
 }
 impact(dead,crit,.5)
 }else combo=0;
 recoilStep()
}
function advance(dt){
 age+=dt;left=Math.max(0,60-age);
 if(left<=0){endMatch();return}
 if(revive>0){
 revive=Math.max(0,revive-dt);
 if(!revive){resetPosition();hero=100;select(slot,true);wep.left=wep.cap;for(let e of enemies){e.due=age+2.4+e.id%4*.55;e.warned=false}}
 }
 if(!revive)move(dt);
 handleWeapon(dt);
 if(!bossSpawn&&age>=40){spawn(true);bossSpawn=true;notify('重型旗舰已入场　击破 +1500',2)}
 if(age>=next&&enemies.length<(age>30?7:5)){spawn();next=age+(age>30?.85:1.18)}
 for(let e of enemies)enemyStep(e,dt);
 if((held&&slot<2)||fireBuffer>0)shoot()
}


const cyan='#7bffea',lemon='#ffe557',dark='#08172bd9',danger='#ff5a4c';

// Shared first-person weapon timing. Limit carry-over to a fraction of a
// period to smooth frame quantization without banking shots while inactive.
function spendRound(){
 if(slot>=4){swipe();return}
 const debt=held&&slot<2?clamp(-wep.cd,0,wep.rate*.86):0;
 wep.cd=wep.rate-debt;wep.left--;shots++;
 inspect=fireBuffer=0;flash=.06;kick=1;cycle=slot>=2?.56:0
}
function dispersion(){
 if(slot>=4)return 0;
 const precision=slot===2?.22:slot===3?.99:.93;
 const still=wep.scatter*(1-precision*ads)*(1-.29*crouch);
 const travel=walking*walking*(slot===1?.003:slot===2?.007:.009)*(1-.52*ads);
 const rise=slot===2?.009:slot===3?.014:.0055;
 return still+travel+heat*heat*rise+Math.min(.034,lift*.066)+.046*dashEnergy()
}
function recoilStep(){
 if(slot>=4){tilt-=.014;yawKick+=.019*swingSide;return}
 const recoil=wep.kick*(1+heat*.81)*(1-.52*ads)*(1-.22*crouch);
 const pattern=[0,.06,-.08,.18,.23,-.25,-.32,-.18,.23,.41,.19,-.4];
 tilt+=recoil;yawKick+=recoil*(pattern[(wep.cap-wep.left-1)%pattern.length]+(rand()-.5)*.2);
 heat=clamp(heat+[.17,.122,.48,.28][slot]);
 report();if(slot>=2){layer(630,81,.51,.72,0);tone(105,30,.38,.27)}
 eject();if(!wep.left)rack()
}
function handleWeapon(dt){
 swingTime=Math.max(0,swingTime-dt);
 for(let w of guns)w.cd=Math.max(-(held&&slot<2&&w===wep&&!reload&&!swap&&w.cd>0?w.rate*.86:0),w.cd-dt);
 if(reload>0){
  let prev=reload;reload=Math.max(0,reload-dt);
  if(prev>wep.reload*.54&&reload<=wep.reload*.54)sample("lock",.37,.95);
  if(prev>.33&&reload<=.33){layer(2660,580,.154,.28,0);sample('pump',.33,1.29)}
  if(!reload){wep.left=wep.cap;tone(390,535,.102,.038)}
 }
 if(cycle>.48&&cycle-dt<=.48)sample(slot===2?'pump':'lock',.37,slot===2?.99:.85);
 cycle=Math.max(0,cycle-dt);
 swap=Math.max(0,swap-dt);if(!wep.left&&!swap&&!reload)rack();inspect=Math.max(0,inspect-dt);
 fireBuffer=carryPress(fireBuffer,dt,!swap&&!reload&&wep.cd<=0&&!revive);
 if(slot===3)livePower=focusPower(livePower,OPTICS[optic].power,dt);
 let aimTo=slot<4&&aiming&&!swap&&!reload&&!revive?1:0;
 ads+=(aimTo-ads)*(1-Math.exp(-dt*(aimTo?[18,23,17,13.4][slot]:22)));
 if(Math.abs(aimTo-ads)<.001)ads=aimTo;
 tilt*=Math.exp(-dt*(slot>1?8:10));yawKick*=Math.exp(-dt*10);heat=Math.max(0,heat-dt*(held?.65:2.8));
 swingX*=Math.exp(-dt*14);swingY*=Math.exp(-dt*14);brake*=Math.exp(-dt*13);
 flash=Math.max(0,flash-dt);pain*=Math.exp(-dt*5.9);kick*=Math.exp(-dt*(slot>1?10:15));
 marker=Math.max(0,marker-dt);streak=Math.max(0,streak-dt);
 view()
}


// Keep the text overlay at native resolution as load changes in the 3D scene.
function pixelBudget(dt){
 if(state!=='play'||dt<=0||document.hidden||detached){windowFrames=windowCost=0;return}
 windowCost+=dt;windowFrames++;
 if(windowCost<1.35)return;
 const fps=windowFrames/windowCost,prior=adaptiveRatio;
 if(fps<43&&setting('adapt','1')!=='0'){
  adaptiveRatio=Math.max(.69,adaptiveRatio-.12);windowFast=0
 }else if(fps>57&&adaptiveRatio<1){
  if(++windowFast>3){adaptiveRatio=Math.min(1,adaptiveRatio+.055);windowFast=0}
 }else windowFast=0;
 if(Math.abs(prior-adaptiveRatio)>.01)gpu.setPixelRatio(S*adaptiveRatio);
 windowCost=windowFrames=0
}
