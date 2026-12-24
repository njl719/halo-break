import {OPTICS,lensIndex,focusPower,fovAt,aimScale,stickGain,pressTime,carryPress,wheelStep} from '../client/handling.mjs';

let optic=lensIndex(setting('optic','1')),livePower=OPTICS[optic].power;
const wheelState={total:0,next:0,last:0,zone:null};

function buildLenses(root){
 // A short reflex cage, a two-ring scope and a long flared objective.
 return OPTICS.map(({ink},i)=>{
  const a=group(root),metal=i===0?0x13796c:i===1?0x6e53c3:0xa35b25;
  a.name='SR-lens-'+i;
  const light=Number('0x'+ink.slice(1));
  if(!i){
   armor(a,black,0,.107,.14,.158,.051,.25);
   armor(a,ti,0,.14,.14,.139,.03,.14);
   for(let sign of [-1,1]){
    armor(a,blued,sign*.086,.209,.153,.021,.14,.074);
    armor(a,metal,sign*.066,.282,.153,.068,.019,.076).rotation.z=-sign*.54;
    box(a,light,sign*.084,.21,.193,.008,.051,.006,true);
    cyl(a,black,sign*.092,.134,.149,.026,.031,'x',16)
   }
   armor(a,black,0,.297,.153,.098,.017,.082);
   box(a,light,0,.218,.177,.008,.008,.004,true);
   armor(a,metal,0,.124,.249,.142,.022,.045);
   for(let j=0;j<4;j++)box(a,light,(j-1.5)*.021,.126,.273,.01,.007,.002,true)
  }else{
   for(let z of [.024,.247])armor(a,black,0,.119,z,.106,.102,.052);
   const far=i===2,front=far?-.234:-.12,back=.31,depth=far?.243:.186;
   cyl(a,black,0,.168,(front+back)/2,.071,back-front,'z',24);
   for(const z of [front,back]){
    const wide=far&&z===front,radius=wide?.126:.093,l=wide?depth:.186;
    cyl(a,blued,0,.168,z,radius,l,'z',24);
    cyl(a,metal,0,.168,z,radius+.003,l*.42,'z',24);
    for(let j of [-1,1])cyl(a,ti,0,.168,z+j*l*.39,radius+.003,.014,'z',24);
    cyl(a,light,0,.168,z-l*.23,radius+.004,.006,'z',24,true)
   }
   cyl(a,black,0,.168,.412,.091,.035,'z',24);
   cyl(a,far?0x482738:0x153c66,0,.168,.432,.072,.01,'z',32,true);
   cyl(a,ti,0,.255,.102,.044,.061);cyl(a,black,-.084,.164,.102,.043,.067,'x');
   cyl(a,metal,0,.29,.102,.047,.016,'y',18);
   if(far){
    for(let j=0;j<12;j++){
     const t=j*pi/6;
     box(a,j%3?ti:light,.042*Math.cos(t),.275,.102+.042*Math.sin(t),.008,.019,.008,j%3===0)
    }
    cyl(a,ti,-.123,.164,.102,.047,.022,'x',16)
   }
   box(a,light,0,.167,.44,.083,.002,.005,true);box(a,light,0,.168,.44,.002,.083,.005,true)
  }
  bake(a);a.children[0].material=metalMat;a.visible=i===1;
  return a
 })
}
function syncOptic(){
 const spec=OPTICS[optic],label=spec.name+'  '+spec.power+'×';
 guns[3].lenses.forEach((lens,i)=>lens.visible=i===optic);
 $('opticSetting').value=String(optic);
 $('opticBtn').hidden=$('opticDock').hidden=slot!==3;
 $('opticBtn').textContent=spec.power+'×';
 $('opticDock').textContent=label+'　换镜';
 $('opticBtn').setAttribute('aria-label','切换狙击镜，当前'+label);
 $('kind').hidden=slot===3
}
function setOptic(i){
 if(i===optic||i<0||i>=OPTICS.length)return;
 optic=i;save('optic',optic);syncOptic();
 if(!ads||slot!==3)livePower=OPTICS[optic].power;
 sample('lock',.23,1.37-.16*i)
}
function nextOptic(){setOptic((optic+1)%OPTICS.length)}
$('opticSetting').onchange=e=>setOptic(lensIndex(e.target.value));
$('opticDock').onclick=nextOptic;

function drawSight(c,w,h,i,power,ready=1,replay=false){
 const x=w/2,y=h/2,s=Math.min(h,w)/800;
 const {ink,name}=OPTICS[i],wide=i===0,far=i===2;
 c.save();c.translate(x,y);c.scale(s,s);
 const line=(x,y,u,v,col,d=1.5)=>{
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=col;c.lineWidth=d;c.stroke()
 };
 const arc=(r,a,b,col,d)=>{
  c.beginPath();c.arc(0,0,r,a,b);c.lineWidth=d;c.strokeStyle=col;c.stroke()
 };
 const round=(x,y,w,h,r)=>{
  c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);
  c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()
 };
 const dark='#0b182a',frost='#f3fdffb8',full=pi*2,dx=Math.min(x/s-28,473);
 function lens(){
  if(wide)round(-dx,-295,dx*2,590,119);
  else{c.moveTo(349,0);c.arc(0,0,349,0,full);c.closePath()}
 }
 // Explicitly open a fresh subpath for the inner mask.
 c.beginPath();c.rect(-x/s,-y/s,w/s,h/s);lens();
 c.fillStyle=wide?'#0614279c':'#030912';c.fill('evenodd');
 c.beginPath();lens();c.lineWidth=10;c.strokeStyle='#132337';c.stroke();
 c.lineWidth=2;c.strokeStyle='#7aa5bf';c.stroke();
 if(!wide){
  arc(338,0,full,'#1b2d45b5',4);
  for(let j=0;j<48;j++){
   if(j%24===0)continue;
   const a=j*pi/24,u=Math.cos(a),v=Math.sin(a),r= j%6===0?318:j%2===0?324:330;
   line(u*r,v*r,u*336,v*336,j%6?frost:ink,j%6?1.5:3)
  }
 }
 for(const d of [4,1.72]){
  const col=d===4?'#f4fcff9c':'#081528';
  if(wide){
   for(let k=0;k<4;k++)arc(26,k*pi/2+.26,k*pi/2+1.31,d===4?dark:ink,d+1);
   for(let t of [-1,1]){
    line(t*37,0,t*66,0,d===4?dark:ink,d+1);
    line(t*dx,0,t*(dx-58),0,d===4?dark:ink,d+1)
   }
  }else{
   for(let t of [-1,1]){
    line(7*t,0,332*t,0,col,d);
    line(0,7*t,0,281*t,col,d);
    for(let j=1;j<=10;j++){
     const p=t*j*(far?24:26),size=j%5===0?11:j%2?4:7;
     line(p,-size,p,size,col,d);line(-size,p,size,p,col,d);
     if(far&&j%2===0)for(let m=1;m<j/2;m++)line(24*m*t-2,24*j,24*m*t+2,24*j,col,d);
    }
    line(t*269,0,t*331,0,col,d+3);
   }
   if(far)arc(16,-pi*.86,-pi*.14,d===4?dark:ink,d)
  }
 }
 arc(2,0,full,dark,3.8);arc(1.34,0,full,wide?ink:far?'#ffb143':'#ff475d',2.65);
 if(!replay&&ready<1){
  arc(43,pi*.25,pi*.75,dark,5);
  arc(43,pi*.25,pi*(.25+.5*ready),ink,3)
 }
 const top=wide?247:286;
 c.beginPath();round(-84,top,168,35,7);c.fillStyle='#061323ee';c.fill();
 c.fillStyle=ink;c.textAlign='center';c.textBaseline='middle';
 c.font='700 19px "Microsoft YaHei",sans-serif';
 c.fillText(name+'   '+Number(power.toFixed(1))+'×'+(replay||touchMode?'':'    [ X ]'),0,top+18);
 for(let j=0;j<3;j++){c.fillStyle=j===i?ink:'#6f8593';c.fillRect((j-1)*26-10,top+33,20,3)}
 c.restore()
}
