// Retired IDs stay reserved. Both courier outfits share one progression bit.
const castIds=[4,5,6,7,8],looks=[...castIds,9];
const legacySuit=id=>looks.includes(id)?id:4;
const pilotOf=id=>id===9?8:id;
const pilotNumber=id=>String(castIds.indexOf(pilotOf(id))+1).padStart(2,'0');
const suits={
 4:{name:'奶娃',file:'naiwa',key:'NAIWA',tone:'#ffda54'},
 5:{name:'小孩',file:'ling',key:'FLARE',tone:'#ff845e'},
 6:{name:'扎啤',file:'scout',key:'SCOUT',tone:'#ffce7b'},
 7:{name:'霸霸',file:'titan',key:'TITAN',tone:'#cdb5f6'},
 8:{name:'鹈骑',file:'pelican',key:'PELICAN',tone:'#57ffe0'},
 9:{name:'鹈骑',file:'sovereign',key:'QIN',tone:'#ffe08b',outfit:'玄冕雪骑'}
};
let suit=legacySuit(Number(setting('suit','4'))),preferredEdge=suit===4?5:4;
let autoSword=setting('autoSword',suit===4&&setting('gun','5')==='5'?'1':'0')==='1';
let returnWeapon=clamp(Number(setting('previousPrimary',setting('gun','0')))||0,0,4)|0;
if(setting('previousPrimary','')===''&&setting('gun','0')==='5')returnWeapon=0;
let kit=false,heroRig=null,lobbySpin=0,heroX=0,heroY=0,heroTween=0;
const showroom=new T.Scene(),portraitCam=new T.PerspectiveCamera(35,1,.12,18);
function studio(scene){
 scene.add(new T.HemisphereLight(0xfffaff,0xa8b4ff,1.96));
 for(let [x,y,z,color,power] of [[-4,7,5,0xffdfba,2.62],[4,1,3,0x91eaff,1.42],[3,3,-5,0xff9b56,4.25],[-4,.2,-3,0x4bdfff,3.5]]){
  let l=new T.DirectionalLight(color,power);l.position.set(x,y,z);scene.add(l)
 }
}
studio(showroom);
const ceramic=new T.MeshStandardMaterial({vertexColors:true,roughness:.485,metalness:.19});
const ringGeo=new T.RingGeometry(.385,.424,40);
const diskGeo=new T.CircleGeometry(.46,36);
const underPilot=new T.MeshBasicMaterial({transparent:true,color:0x06122d,opacity:.35,depthWrite:false});
const teamMats=[0x4bffff,0xff4539,0xffc841,0xa5edff].map(color=>new T.MeshBasicMaterial({color,transparent:true,opacity:.89,depthWrite:false}));
function replica(i){
 const w=guns[i],copy=w.model.clone();
 copy.visible=true;copy.rotation.set(0,0,0);copy.scale.setScalar(1);copy.position.setScalar(0);
 for(let part of [w.mag,w.bolt,w.grip]){
  let proxy=copy.children[w.model.children.indexOf(part)];
  if(proxy){proxy.position.setScalar(0);if(part===w.grip)proxy.visible=false}
 }
 return copy
}
function rig(index,parent,show=false){return edition(legacySuit(index),parent,show)}
function animateRig(a,p,dt,t){
 const act=a.show?actorTap(a):null,prior=a.mood;
 if(act)a.mood=1;
 animateEdition(a,p,dt,t,act);
 if(a.show)performGesture(a,act,t);
 a.mood=prior
}
function showPilot(){
 if(!kit)return;
 if(heroRig)retireRig(heroRig);
 heroRig=rig(suit,showroom,true);heroTween=1;
}
function renderPilot(dt){
 if(!heroRig)return;
 const narrow=A<=1, staging=!!net;
 let fov=narrow?46:A<1.38?36.2:33.6;
 portraitCam.fov=fov;portraitCam.aspect=A;portraitCam.updateProjectionMatrix();
 const distance=(narrow?4.7:3.68)+(heroRig.index===4?(narrow?.51:.46):0);
 portraitCam.position.set(0,1.46,distance);portraitCam.lookAt(0,narrow?1.19:1.345,0);
 const width=2*distance*Math.tan(fov*pi/360)*A;
 heroTween*=Math.exp(-dt*8);
 let root=heroRig.root;
 root.position.set((narrow?.24:(staging?.265:.151))*width+.09*heroTween,narrow?.35:-.14-.11*heroTween,0);
 if(heroRig.index>=5){root.position.y+=narrow?.07:.123;root.scale.setScalar(narrow?.92:.87)}
 if(heroRig.index===4){root.position.y+=narrow?.14:.198;root.scale.setScalar(narrow?.964:.94)}
 if(heroRig.index>=8){if(narrow)root.position.x-=.017*width;root.position.y+=narrow?.985:.827;root.scale.setScalar(narrow?.493:.546)}
 if(A>1&&A<1.38&&!staging){
  const q=clamp((1.38-A)/.38);
  root.scale.multiplyScalar(1-(heroRig.index>=8?.152:.219)*q);
  root.position.y+=q*(heroRig.index>=8?.099:.306)
 }
 root.rotation.y=(heroRig.index===4?-.83:heroRig.index===9?-.94:heroRig.index===8?-1.351:heroRig.index>=5?-.575:-.66)+.065*Math.sin(menuClock*.84)+heroX*.14+heroTween*.45+lobbySpin;
 heroRig.mood=net?visibleReaction(net.me):0;
 animateRig(heroRig,[0,0,0,0,-heroY*.064,slot,0,0,0,0,0,0,0,0,0],dt,menuClock);
 gpu.clearDepth();gpu.render(showroom,portraitCam)
}
// Render actual loadouts into small transparent WebGL thumbnails.
function thumbnails(){
 const scene=new T.Scene();studio(scene);
 const camera=new T.OrthographicCamera(-1,1,1,-1,.05,10);
 function capture(canvas,thing,x,y,size,aspect=1){
  const w=canvas.width,h=canvas.height;
  const rt=new T.WebGLRenderTarget(w,h,{samples:2});rt.texture.colorSpace=T.SRGBColorSpace;
  camera.left=-size*aspect;camera.right=size*aspect;camera.top=size;camera.bottom=-size;camera.updateProjectionMatrix();
  camera.position.set(x,y,4);camera.lookAt(x,y,0);
  scene.add(thing);gpu.setRenderTarget(rt);gpu.setClearColor(0,0);gpu.clear();gpu.render(scene,camera);
  const pixels=new Uint8Array(w*h*4);
  gpu.readRenderTargetPixels(rt,0,0,w,h,pixels);
  gpu.setRenderTarget(null);gpu.setClearColor(0,1);rt.dispose();scene.remove(thing);
  const c=canvas.getContext('2d'),data=c.createImageData(w,h);
  for(let j=0;j<h;j++)data.data.set(pixels.subarray((h-j-1)*w*4,(h-j)*w*4),j*w*4);
  c.putImageData(data,0,0)
 }
 for(let i=0;i<4;i++){
  const model=replica(i);
  model.rotation.set(.074,1.37,-.079,'ZYX');
  capture($('gun'+i),model,[.07,.11,-.03,-.105][i],-.038,[.348,.369,.37,.422][i],2.62)
 }
 for(let i=0;i<3;i++){
  const model=visibleKnife(i);
  model.rotation.set(-.031,.16,1.34,'ZXY');
  capture($('knife'+i),model,-.147,.04,.149,2.62);
  $('art'+i).getContext('2d').drawImage($('knife'+i),0,0)
 }
 const sword=rainKit.core.clone();sword.rotation.z=1.373;
 capture($('gun5'),sword,-.33,.109,.305,2.62);
 if(kit)for(let i=4;i<=9;i++){
  const a=rig(i,scene,true);a.root.rotation.y=i>=8?-.81:-.23;
  animateRig(a,[0,0,0,0,0,i===4?5:0,0,0,0,0,0,0,0,0,0],0,0);
  capture($('face'+i),a.root,i>=8?-.205:0,i===4?1.827:i===9?1.821:1.779,i===4?.392:i===7?.39:i>=8?.501:.58);
  const icon=document.createElement('canvas');icon.width=icon.height=96;
  icon.getContext('2d').drawImage($('face'+i),0,0,96,96);
  $('entrySuits').children[looks.indexOf(i)].prepend(icon)
 }
}
