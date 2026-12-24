// Orthographic and first-person cameras draw the same scene. The public
// campus overview is the visual reference for the initial three views.
import {frontSpans} from '../shared/houses.mjs';
const surveyStops=[
 ['all','全校',0,-43,1.12,5],['north','北区',0,0,3.08,5],
 ['library','图书馆',23,-237,5.69,0],['field','田径场',-157,-21,5.13,4],
 ['south','南区',0,380,3.18,9],['gate','南门',34,486,7.8,10],
 ['park','马术公园',-9,-542,3.01,12]
];
const survey={active:false,eye:new T.OrthographicCamera(-1,1,1,-1,1,3800),
 x:0,q:0,yaw:0,step:3.08,touch:new Map(),place:5,preset:1,ready:false};
const surveyPane=$('surveyPane'),surface=$('surveySurface');
const surveyScale=()=>survey.step*(W<H?Math.min(W/1260,H/1930):Math.min(W/1760,H/1040));
// Labels are sparse at campus scale. They share the orthographic projection
// and move with their own roofs, even after a turn, pinch or resize.
const campusPins=[],surveyLabels=$('surveyLabels');
function campusAnchor(house,place,x,q,height,minimum=0){
 const node=document.createElement('button'),h=house==null?null:buildings[house];
 node.hidden=true;node.type='button';
 node.textContent=h?h.title:schoolPlaces[place][0];
 if(h)node.dataset.house=String(h.id);
 else node.dataset.place=String(place);
 const choose=()=>{if(h)setInterior(h);else setPlace(place);confirmTone()};
 node.onclick=e=>{if(e.detail===0)choose()};
 surveyLabels.appendChild(node);
 campusPins.push({node,point:new T.Vector3(x??h.x,height??h.roof,(q??(h.z-MID))+MID),minimum,choose})
}
campusAnchor(0,null,28,-244,19);
campusAnchor(1);
campusAnchor(null,10,33,517,13);
campusAnchor(null,4,-175,-20,1.5);
campusAnchor(null,7,-28,156,8.9);
campusAnchor(null,12,65,-534,1.62);
campusAnchor(2);
campusAnchor(null,9,-34,386,1.3,1.11);
campusAnchor(null,2,-134,-326,18);
campusAnchor(null,5,32,77,1.4,.76);
campusAnchor(null,3,172,-258,17,.65);
campusAnchor(null,6,-191,97,16,.82);
campusAnchor(null,8,-185,260,1.5,.72);
campusAnchor(null,11,-184,-473,19,.89);
campusAnchor(null,1,66,-336,1.6,.95);
campusAnchor(null,13,-130,-729,1.1,1.37);
for(const id of [16,3,4,6,15,8,25,10,11,29,26,30,31,17,24,20,9,14,13,23,21,22,5,18,19,27,28,7,12]){
 campusAnchor(id,null,null,null,null,[16,3,4,15,25,30].includes(id)?1.63:2.34)
}
function showCampusLabels(){
 const key=[W,H,survey.x,survey.q,survey.step,survey.yaw,survey.active,survey.ready].join('/');
 if(surveyLabels.hidden||survey.drawn===key)return;
 survey.drawn=key;
 if(!survey.ready){for(const {node} of campusPins)node.hidden=true;return}
 const obstacles=[];
 for(const item of [atlas.querySelector('header'),$('surveyViews'),$('surveyTools'),$('surveyInfo'),$('mapCredit')]){
  const r=item.getBoundingClientRect();
  obstacles.push([r.left-5,r.top-4,r.right+5,r.bottom+6])
 }
 const s=surveyScale(),limit=Math.max(5,Math.min(24,Math.round(W*H/56000)));
 const size=clamp(H*.014,11,14);
 let count=0;
 const screen=new T.Vector3();
 for(const {node,point,minimum} of campusPins){
  screen.copy(point).project(survey.eye);
  const x=Math.round((1+screen.x)*W/2),y=Math.round((1-screen.y)*H/2);
  const half=Math.ceil((node.textContent.length*size*1.04+20)/2);
  const top=y-Math.ceil(size*1.35+14),end=y+4;
  const show=count<limit&&s>=minimum&&x-half>=6&&x+half<=W-6&&top>10&&end<H-9&&
   !obstacles.some(([l,t,r,b])=>x+half+9>l&&x-half-9<r&&end+6>t&&top-6<b);
  node.hidden=!show;
  if(show){
   node.style.transform='translate('+x+'px,'+(y-5)+'px) translate(-50%,-100%)';
   obstacles.push([x-half,top,x+half,end]);count++
  }
 }
}
$('surveyNames').onclick=()=>{
 surveyLabels.hidden=!surveyLabels.hidden;
 $('surveyNames').setAttribute('aria-pressed',String(!surveyLabels.hidden));
 survey.drawn=null
};
function surveyHelp(){
 $('surveyHint').textContent=!survey.ready?'正在载入校园模型…':
   touchMode?'单指拖动，双指缩放，点楼宇进楼':'拖动平移，滚轮缩放，点楼宇进楼';
 $('surveyWalk').disabled=!survey.ready
}
function surveyStop(key){
 const idx=surveyStops.findIndex(a=>a[0]===key);
 const i=idx<0?1:idx,[id,title,x,q,s,place]=surveyStops[i];
 Object.assign(survey,{x,q,step:s,yaw:27.5,place,preset:i});
 if(W<H&&i===0){survey.step=1.41;survey.yaw=11.25}
 $('surveyName').textContent=i===0?'鹤鸣风光　全景':(i===2||i>=5)?schoolPlaces[place][0]:title+'  /  '+schoolPlaces[place][0];
 for(const [j,b] of Array.from($('surveyViews').children).entries())b.setAttribute('aria-pressed',String(i===j));
 if(!race)mapBookmark('gis='+id)
}
function enterSurvey(key){
 if(!atlas.open)return;
 survey.active=true;survey.drawn=null;survey.ready=!!districts[SCHOOL].room.userData.landmarks;
 surveyPane.hidden=false;atlas.classList.add('surveying');
 atlas.classList.remove('within');atlasState.house=null;
 $('outdoorTab').setAttribute('aria-pressed','false');$('indoorTab').setAttribute('aria-pressed','false');
 $('gisTab').setAttribute('aria-pressed','true');
 $('surveyWalk').textContent=race?'传送并继续':'从这里漫游';
 surveyStop(key);surveyHelp()
}
function leaveSurvey(){
 if(!survey.active)return;
 survey.active=false;survey.touch.clear();surveyPane.hidden=true;
 $('gisTab').setAttribute('aria-pressed','false');
 atlas.classList.remove('surveying')
}
function renderSurvey(dt){
 const {x,q,yaw,eye}=survey;
 const y=31.5*pi/180,a=yaw*pi/180,scale=surveyScale();
 const w=W/(2*scale),h=H/(2*scale);
 Object.assign(eye,{left:-w,right:w,top:h,bottom:-h});eye.updateProjectionMatrix();
 const pivot=new T.Vector3(x,1,q+MID);
 eye.position.copy(pivot).addScaledVector(new T.Vector3(Math.cos(y)*Math.sin(a),Math.sin(y),Math.cos(y)*Math.cos(a)),1614);
 eye.lookAt(pivot);
 eye.updateMatrixWorld();showCampusLabels();
 cam.position.copy(eye.position);cam.fov=66;
 animateArena(performance.now()*.001,dt);
 const fog=world.fog,sky=cam.userData.sky,old=world.background;
 world.fog=null;sky.visible=false;world.background=new T.Color(0xe1e8ea);
 gpu.clear();
 try{gpu.render(world,eye)}
 finally{world.fog=fog;world.background=old;sky.visible=true}
 if(!survey.ready&&districts[SCHOOL].room.userData.landmarks){survey.ready=true;surveyHelp()}
}
function surveyDelta(dx,dy){
 const s=surveyScale(),a=survey.yaw*pi/180,r=dx/s,v=dy/(s*Math.sin(31.5*pi/180));
 return [Math.cos(a)*r+Math.sin(a)*v,-Math.sin(a)*r+Math.cos(a)*v]
}
function surveyMove(x,q){
 survey.x=clamp(x,-306,306);survey.q=clamp(q,-721,626);
 const next=nearestPlace(survey.x,survey.q+MID);
 if(next!==survey.place){
  survey.place=next;
  $('surveyName').textContent='附近  /  '+schoolPlaces[next][0]
 }
}
function zoomSurvey(f,x=W/2,y=H/2){
 const [u,v]=surveyDelta(x-W/2,y-H/2);
 survey.step=clamp(survey.step*f,.72,17.1);
 const [a,b]=surveyDelta(x-W/2,y-H/2);
 surveyMove(survey.x+u-a,survey.q+v-b)
}
function surveyPick(x,y){
 if(!survey.ready)return;
 const p=new T.Vector3(x*2/W-1,1-y*2/H,-1).unproject(survey.eye);
 const d=survey.eye.getWorldDirection(new T.Vector3());
 const at=height=>[p.x+d.x*(height-p.y)/d.y,p.z+d.z*(height-p.y)/d.y];
 let winner=null,best=-1;
 for(const h of buildings){
  for(let k=h.count;k>=0;k--){
   const [x,z]=at(h.roof*k/h.count+1),[u,v]=inHouse(h,x,z);
   const half=(frontSpans[h.id]||h.w)*.5,offset=h.id===1?31.8*(u/84.5)**2:0;
   const inside=Math.abs(u)<=half+.83&&v>=-h.Z-1+offset&&v<=(h.id===1?h.Z+offset:frontZ(h,u))+1;
   const library=h.id===0&&x>=-10&&x<=66&&z-MID>=-286&&z-MID<=-219;
   const height=h.roof*k/h.count+1;
   if((inside||library)&&height>best){
    winner=h;best=height;break
   }
  }
 }
 if(winner)setInterior(winner,0);
 else{
  const [x,z]=at(1);
  const place=nearestPlace(x,z);
  setPlace(place)
 }
 confirmTone()
}
for(const [key,title] of surveyStops){
 const b=document.createElement('button');b.textContent=title;
 b.onclick=()=>{surveyStop(key);confirmTone()};$('surveyViews').append(b)
}
$('gisTab').onclick=()=>{enterSurvey('north');confirmTone()};
$('surveyReset').onclick=()=>surveyStop(surveyStops[survey.preset][0]);
$('surveyLeft').onclick=()=>{survey.yaw-=15};
$('surveyRight').onclick=()=>{survey.yaw+=15};
$('surveyPlus').onclick=()=>zoomSurvey(1.32);
$('surveyMinus').onclick=()=>zoomSurvey(1/1.32);
$('surveyWalk').onclick=()=>{
 if(!survey.ready)return;
 setPlace(survey.place);visitSelection()
};
surface.addEventListener('wheel',e=>{
 e.preventDefault();e.stopPropagation();
 zoomSurvey(Math.exp(-clamp(e.deltaY*(e.deltaMode?16:1)*.002,-.55,.55)),e.clientX,e.clientY)
},{passive:false});
surface.onpointerdown=e=>{
 if(e.button!==0)return;
 surface.setPointerCapture(e.pointerId);
 survey.touch.set(e.pointerId,[e.clientX,e.clientY]);
 if(survey.touch.size===1){
  survey.down=[e.clientX,e.clientY];
  survey.label=campusPins.find(n=>n.node===e.target)
 }
 survey.dragged=survey.touch.size>1
};
surface.onpointermove=e=>{
 const p=survey.touch.get(e.pointerId);if(!p)return;
 const x=e.clientX,y=e.clientY;
 if(Math.hypot(x-survey.down[0],y-survey.down[1])>5)survey.dragged=true;
 if(survey.touch.size===1){
  if(survey.dragged){
   const [dx,dz]=surveyDelta(x-p[0],y-p[1]);
   surveyMove(survey.x-dx,survey.q-dz)
  }
 }else if(survey.touch.size===2){
  const [tx,ty]=Array.from(survey.touch.values()).find(v=>v!==p);
  const old=Math.hypot(tx-p[0],ty-p[1]);
  if(old>8)zoomSurvey(Math.hypot(x-tx,y-ty)/old,(x+tx)/2,(y+ty)/2)
 }
 p[0]=x;p[1]=y
};
surface.onpointerup=e=>{
 if(!survey.touch.delete(e.pointerId))return;
 if(!survey.dragged&&!survey.touch.size){
  if(survey.label)survey.label.choose();else surveyPick(e.clientX,e.clientY)
 }
};
surface.onlostpointercapture=surface.onpointercancel=e=>survey.touch.delete(e.pointerId);
surface.onkeydown=e=>{
 if(e.key==='+'||e.key==='=')zoomSurvey(1.32);
 else if(e.key==='-')zoomSurvey(1/1.32);
 else if(e.key.startsWith('Arrow')){
  const [x,z]=surveyDelta((e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0)*70,
                           (e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0)*70);
  surveyMove(survey.x+x,survey.q+z)
 }else return;
 e.preventDefault()
};
