import {sizes,routeNames,arenaTips} from '../shared/wings.mjs';

function resetSolids(index){
 walls.length=0;
 for(const rect of layouts[index])wall(...rect);
}
const architecture=[
 // tile, raised stone, beam, secondary beam, line, luminous edge, accent
 [0x788c9d,0xd7dfd6,0x2a4760,0x186668,0xf0b559,0x63eff2,0xb63f30],
 [0x35485e,0x677e94,0x1d324c,0x1b6b86,0xffaa48,0x52efff,0xb6475b],
 [0xe5b17c,0xffdfac,0x904c39,0x157477,0xffce6e,0x73f6de,0xbb6438],
 [0xd9c5aa,0xffedcd,0x1e4052,0x197b7c,0xffaf3c,0x99fbdf,0xbc513f],
 [0xf6e1c8,0xe1e9e3,0x284656,0x228584,0xffb633,0x8fffcf,0xba5642]
];
// Inclined tops follow the exact analytic plane used for feet and rays.
// A closed solid prevents gaps at the sides when viewed from below.
function incline(batch,b,base,color,rail,hot){
 const [x,z,w,d,y,,,slope]=b;
 const lo=y-slope*d/2,hi=y+slope*d/2;
 const geo=new T.BoxGeometry(w,1,d);
 const p=geo.attributes.position;
 for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)<0?.88:y+slope*p.getZ(i));
 geo.computeVertexNormals();mesh(batch,geo,base,x,0,z);
 const path=group(batch,x,y,z),len=Math.hypot(d,hi-lo);
 path.rotation.x=-Math.atan(slope);
 box(path,color,0,.011,0,w-.07,.02,len);
 for(const s of [-1,1]){
  box(path,rail,s*(w/2-.125),.031,0,.23,.046,len+.01);
  box(path,hot,s*(w/2-.148),.06,0,.042,.012,len-.13,true)
 }
 for(let i=-len/2+.42;i<len/2;i+=.56)box(path,rail,0,.024,i,w-.54,.006,.018);
 for(let i=-1;i<2;i++)for(const s of [-1,1]){
  const z=-Math.sign(slope)*len*.26+i*.38;
  box(path,base,.319*s,.034,z,.82,.012,.213).rotation.y=s*Math.sign(slope)*.5;
  box(path,hot,.319*s,.047,z,.75,.012,.112,true).rotation.y=s*Math.sign(slope)*.5
 }
}
function buildTerraces(id,root){
 const [w,d]=sizes[id],base=group(root),rise=group(root);
 const [tile,face,beamColor,alt,line,glow,red]=architecture[id];
 const neutral=id===2?0xc78553:id===1?0x293b58:id===0?0x455d6e:0xb69a82;
 const lake=id===LAKE;
 // Continue the central floor with broad quieter lanes at the same level.
 if(id!==SCHOOL){
 box(base,neutral,0,.36,MID,w*2,.998,d*2);
 const nx=Math.round(w/1.62),nz=Math.round(d/1.62),sx=w/nx,sz=d/nz;
 for(let i=-nx;i<nx;i++)for(let j=-nz;j<nz;j++){
  const x=(i+.5)*sx,q=(j+.5)*sz;
  let c=tile;
  if(id===3)c=Math.abs(x)>12.6?0x9d5042:Math.abs(x)<2?0xe7d5b6:(i+j)%4?0xd7c6b2:0xd1bda6;
  if(!lake&&Math.abs(x)<6.1&&Math.abs(q)<13)continue;
  box(base,c,x,lake?.93:.905,MID+q,sx-.014,lake?.136:.066,sz-.014);
 }
 for(const s of [-1,1]){
  const x=s*(w-.71);
  const groundY=lake?1.008:.95;
  for(let i=0;i<2;i++)box(base,face,x-s*i*.22,groundY,MID,.06,.013,2*d-.55);
  for(let i=-d+1;i<d;i+=3.2){
   for(const sign of [-1,1]){
    box(base,line,x-s*.76+sign*.17,groundY,MID+i,.402,.015,.099).rotation.y=-sign*s*.55
   }
  }
  if(lake){
   for(let j=0;j<2;j++)box(base,0xffead6,s*(12.64+j*1.19),1.009,MID,.063,.016,d*2);
   box(base,0x267a79,0,1.005,MID+s*23.5,24.1,.015,.2);
  }
 }
 }
 for(const b of layouts[id]){
  const [x,z,a,h,top,bottom,kind]=b;
  if(kind==='core')continue;
  if(kind==='slope'){incline(rise,b,beamColor,id===1?0x4e6b80:face,alt,line);continue}
  if(kind==='boundary'){
   const len=Math.max(a,h);
   if(id===SCHOOL){box(rise,alt,x,1.14,z,a,.44,h);box(rise,glow,x,1.398,z,a,.044,h,true);continue}
   const border=group(rise,x,1,z);
   border.rotation.y=a>h?z>MID?pi:0:x>0?-pi/2:pi/2;
   const high=top-1;
   box(border,beamColor,0,high/2-.05,0,len,high+.1,.32);
   const n=Math.round(len/2.73);
   for(let j=0;j<n;j++){
    let mid=len*((j+.5)/n-.5);
    box(border,id===1?alt:face,mid,high*.51,.173,len/n-.055,high*.75,.055);
    if(id===2||id===0)box(border,alt,mid,high*.54,.211,.31,.31,.027).rotation.z=.785;
    if(id===3){
     box(border,red,mid,high*.48,.209,len/n-.08,.127,.018);
     box(border,beamColor,mid,high*.49,.227,.27,.27,.025).rotation.z=.785
    }
    if(id===1&&j%2===0)box(border,line,mid,.47,.211,.09,.435,.02).rotation.z=-.42;
   }
   box(border,id===0?red:alt,0,high-.028,0,len,.094,.394);
   box(border,id===1&&x>0?0xff6399:glow,0,high-.14,.196,len-.01,.033,.03,true);
   continue;
  }
  const platform=kind==='bridge'||kind==='terrace',step=kind==='vault'||kind==='bench';
  const H=top-bottom,g=group(rise,x,bottom,z);
  const outer=kind==='brick'||kind==='upper',paint=id===1?(x>0?red:alt):outer?red:platform?alt:face;
  box(g,paint,0,H/2,0,a,H,h);
  box(g,platform?face:beamColor,0,H-.053,0,a+.028,.119,h+.028);
  box(g,platform?tile:step?line:face,0,H+.006,0,a-.16,.018,h-.16);
  if(platform){
   for(let i=-a*.5+.55;i<a*.5-.21;i+=.69)box(g,neutral,i,H+.018,0,.014,.005,h-.24);
   for(const side of [-1,1]){
    box(g,alt,side*(a*.5-.217),H+.02,0,.113,.012,h-.12);
    box(g,kind==='bridge'?line:glow,0,H+.022,side*(h*.5-.187),a-.19,.012,.052,true)
   }
  }
  for(let k=0;k<4;k++){
   const s=group(g),L=k%2?h:a,F=(k%2?a:h)/2;
   s.rotation.y=k*pi/2;
   const v=H-.214;
   box(s,beamColor,0,v,F+.02,L,.14,.055);
   box(s,step?line:glow,0,v+.019,F+.056,L-.13,.047,.017,true);
   if(kind==='bridge'||H<.6)continue;
   if(id===LAKE&&outer){
    for(let j=.22;j<H-.27;j+=.206)box(s,0x944332,0,j,F+.009,L-.067,.014,.018);
   }
   for(const side of [-1,1])box(s,id===2?0xd09762:beamColor,side*(L/2-.058),H*.48,F+.02,.096,H*.93,.045);
   box(s,beamColor,0,.101,F+.02,L,.185,.046);
   if(H>.92){
    if(platform||id===1){
     const count=Math.floor(L/.293);
     for(let j=1;j<count;j++){
      box(s,platform?beamColor:neutral,L*(j/count-.5),H*.455,F+.024,.075,H-.59,.06)
     }
    }else if(L>1){
     const c=group(s,0,H*.467,F+.035);
     const sc=Math.min(.89,H*.37,L*.36);c.scale.setScalar(sc);
     box(c,beamColor,0,0,0,.97,.97,.052).rotation.z=.785;
     box(c,outer?line:alt,0,0,.036,.73,.73,.036).rotation.z=.785;
     if(id===2)cyl(c,glow,0,0,.078,.252,.055,'z',9,true);
     else for(let u of [-1,1])box(c,face,.158*u,0,.082,.125,.52,.037).rotation.z=-.39
    }
   }
  }
  if(kind==='vault'){
   const sign=(x>0?1:-1)*(id<=1?-1:1);
   for(const s of [-1,1])box(g,beamColor,.192*s,H+.022,0,.48,.015,.096).rotation.y=-s*sign*.52;
  }
 }
 if(id===SCHOOL){bake(rise,true);return}
 // Entrances use the same arm of the map as the fixed-north radar.
 for(const s of [-1,1]){
  const b=layouts[id].find(b=>b[6]==='terrace'&&b[0]*s>0);
  const x=s*(w+.35),z=b[1],y=b[4]+1.96;
  if(id!==2){
   const badge=group(rise,x,y,z);
   badge.rotation.y=-s*pi*.5;
   const flag=s>0?red:alt;
   for(const j of [-1,1])box(badge,beamColor,j*.94,-2.23,0,.124,6.7,.183);
   box(badge,beamColor,0,0,0,2.48,2.39,.31);
   box(badge,flag,0,0,.156,2.26,2.18,.054);
   for(const j of [-1,1])box(badge,j<0?glow:face,0,j*1.124,.2,2.37,.084,.11,true);
   label(root,s<0?'A':'B',x-.225*s,y,z,4.84,1.46,'#fff7dc').rotation.y=badge.rotation.y
  }
  if(id===LAKE||id===1){
   // Distinct soffit and sill at the two ends of each through route.
   const edge=layouts[id].find(b=>b[6]==='bridge'),width=edge[2],depth=edge[3];
   for(const side of [-1,1]){
    const sign=group(rise,s*(width*.5+.038),3.07,MID+side*(depth*.5+.045));
    box(sign,beamColor,0,0,0,.19,2.08,.19);
    box(sign,glow,-s*.022,.03,.107*side,.107,1.9,.045,true);
    box(rise,line,s*width*.35,4.325,MID+side*(depth*.5+.041),width*.22,.072,.03,true);
   }
   for(let k=-1;k<=1;k++){
    box(rise,glow,s*3.98,4.102,MID+k*depth*.31,2.87,.015,.082,true);
    box(rise,beamColor,s*3.98,4.124,MID+k*depth*.31,3.02,.014,.138)
   }
  }
 }
 bake(base);bake(rise,true);
}
