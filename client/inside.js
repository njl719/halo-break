// One shell batch per building. Extra detail is streamed by proximity and
// storey. All solids use the shared collision coordinates, including ramps.
let fixtureTask;
function fixtureLibrary(){
 return fixtureTask??=fetch('/fixtures.bin?v=8',{signal:AbortSignal.timeout(26000)})
 .then(r=>{if(!r.ok)throw Error('Interior kit unavailable');return r.arrayBuffer()})
 .then(b=>JSON.parse(new TextDecoder().decode(unpackMember(new Uint8Array(b),gunzipSync))))
 .catch(e=>{fixtureTask=null;throw e})
}
function buildInteriors(parent){
 const shell=group(parent),swatches=new Map(),catalog=[];
 let kit=null,retry=0;
 const paper=0xf4eadd,ivory=0xfff6d7,frost=0xd2e2e2,sand=0xe0c29b,earth=0xa84533;
 const sky=0x72dddc,teal=0x0c787b,midnight=0x1b3849,brass=0xffc555,sun=0xffeb96;
 const oak=0xbf8350,brown=0x704237,steel=0x628091,peach=0xc05b3e;
 const lamp=0xfff6c1;
 // Derivatives provide stable world-scale cladding and mortar even when a
 // room is magnified. Sill light and contact shade stay in local space.
 const shader=new T.ShaderMaterial({side:T.DoubleSide,
 vertexShader:`
 attribute vec4 finish;
 varying vec4 hue; varying vec3 point; varying float distanceToEye;
 void main(){
   vec4 eye=modelViewMatrix*vec4(position,1.);
   point=position;hue=vec4(finish.rgb*finish.rgb,finish.a*255.);distanceToEye=projectionMatrix[3][3]>.5?0.:length(eye.xyz);
   gl_Position=projectionMatrix*eye;
 }`,fragmentShader:`
 varying vec4 hue; varying vec3 point; varying float distanceToEye;
 uniform vec2 halfSize;
 uniform sampler2D exposure;
 uniform float attic;

 float seam(vec2 p,float a){
   vec2 f=abs(fract(p-.5)-.5);
   vec2 grad=max(fwidth(p),vec2(.001));
   vec2 scale=1.-smoothstep(vec2(.15),vec2(.7),grad);
   vec2 m=scale*(1.-smoothstep(vec2(.0),grad+a,f));
   return max(m.x,m.y);
 }
 void main(){
   vec3 normal=normalize(cross(dFdx(point),dFdy(point)));
   vec3 p=point;float k=hue.a;
   vec2 edge=halfSize-abs(p.xz);
   float wall=min(edge.x,edge.y);
   float course=mod(p.y-.996,3.57);
   float above=.6+.3*normal.y;
   vec2 coord=p.xz/(halfSize*2.)+.5;
   vec4 ambient=texture2D(exposure,coord);
   bool top=p.y>=attic-.034;
   float daylight=top?1.:ambient.g;
   float close=1.-smoothstep(.0,1.18,course);
   float ao=top?ambient.b:p.y<4.35?ambient.a:ambient.r;

   float direct=max(dot(normal,normalize(vec3(-.43,1.,-.52))),0.);
   float warm=clamp(1.-abs(wall)*.27,0.,1.);
   vec3 color=hue.rgb;
   vec3 shade=vec3(.52,.64,.78)*(.78+.22*above)+vec3(.58,.448,.306)*direct;
   if(k>.5&&k<1.5){
    vec2 v=vec2(abs(normal.z)>.5?p.x:p.z,p.y)*vec2(2.26,5.);
    v.x+=.5*mod(floor(v.y),2.);
    color*=1.-seam(v,.019)*.161;
   }
   if(k>1.5&&k<2.5){
    if(normal.y>.5){
     float joint=seam(p.xz*vec2(.76,.76),.013);
     color*=1.-.212*joint;
     color*=.76+.24*smoothstep(.18,1.,wall);
     float sash=abs(fract((p.x+.41*p.z)*.316)-.5);
     float light=smoothstep(.06,.138,sash)*smoothstep(.1,.25,edge.y)*
       (1.-smoothstep(2.1,4.,edge.y));
     color*=vec3(.69,.755,.845)+light*vec3(.27,.169,.087);
     if(!top){
      color+=daylight*vec3(.55,.36,.13);
      color*=.89+.12*mod(floor(p.x*.76)+floor(p.z*.76),2.);
     }
    }else if(normal.y<-.5){
     color*=vec3(1.36,1.22,1.09)*(1.-.123*seam(p.xz*1.52,.014));
    }
   }
   if(k>2.5&&k<3.5)shade=vec3(1.33,1.32,1.25);
   if(k>3.5&&k<4.5)shade=vec3(.31,.41,.57);
   if(k>4.5&&k<5.5)color*=.82+.18*smoothstep(.04,.84,course);
   if(k<2.5||k>4.5){
    if(abs(normal.y)<.4&&wall>-.019){
     color*=.75+.25*smoothstep(.035,.95,min(course,3.57-course));
    }
   }
   if(k>5.5&&k<6.5){
    float y=smoothstep(1.1,2.87,course);
    float u=abs(normal.z)>.5?p.x:p.z;
    float glint=smoothstep(.52,.59,fract(.35*(u+course*.62)))*(1.-smoothstep(.64,.73,fract(.35*(u+course*.62))));
    vec3 gradient=mix(vec3(.025,.091,.132),vec3(.181,.334,.419),y);
    color=mix(gradient,color,.28)+glint*.033;
    shade=vec3(.8+.18*direct);
   }
   if(wall>.13&&k!=3.){
    color*=mix(vec3(.86,.87,.98),vec3(1.105,1.036,.87),min(1.,warm+daylight));
    color*=1.-(1.-ao)*(.16+close*.81);
    if(!top&&abs(normal.y)<.5)color*=.78+.23*smoothstep(.01,.54,min(course,3.39-course));
    if(!top)color*=1.-.31*smoothstep(4.,41.,distanceToEye)*smoothstep(.03,1.1,wall);
   }
   color*=shade;
   float fog=1.-exp(-pow(distanceToEye*.00195,2.));
   gl_FragColor=vec4(mix(color,vec3(.56,.73,.75),fog),1.);
   #include <colorspace_fragment>
 }`,uniforms:{halfSize:{value:new T.Vector2(1,1)},exposure:{value:null},attic:{value:25}}});
 // Bake soft contact shade and strips of daylight once, at game load.
 function bake(h){
  const rate=compactGraphics?5:8,W=Math.ceil(h.w*rate),D=Math.ceil(h.d*rate),bytes=new Uint8Array(W*D*4);
  const {parts,apertures}=planOf(h).floors[1];
  const ix=u=>(u/h.w+.5)*W,iz=v=>(v/h.d+.5)*D;
  for(let i=0;i<bytes.length;i+=4)bytes[i]=bytes[i+2]=bytes[i+3]=255;
  for(const w of apertures){
   if(w.axis||w.sign<0)continue;
   for(let j=0;j<D;j++)for(let i=0;i<W;i++){
    const d=(D-j-.5)*h.d/D,x=((i+.5)/W-.5)*h.w;
    const strength=clamp((w.width*.5-Math.abs(x+.53*d-w.at))*6)*clamp((5.3-d)*3)*clamp((d-.79)*4);
    bytes[(i+j*W)*4+1]=Math.max(bytes[(i+j*W)*4+1],Math.round(strength*255))
   }
  }
  for(const b of [...parts,...planOf(h).floors[h.count].parts]){
   if(['stair','slab','roof','cap','portal','awning','balcony','rail','fin'].includes(b.key))continue;
   const roof=b.n===h.count;
   for(let j=Math.max(0,Math.floor(iz(b.f-.85)));j<Math.min(D,iz(b.a+1.02));j++){
    for(let i=Math.max(0,Math.floor(ix(b.l-.85)));i<Math.min(W,ix(b.r+1.37));i++){
     const px=((i+.5)/W-.5)*h.w,pz=((j+.5)/D-.5)*h.d,k=(i+j*W)*4;
     const u=px-b.x,v=pz-b.z;
     const dx=Math.max(0,Math.abs(u)-b.w*.5),dz=Math.max(0,Math.abs(v)-b.d*.5);
     const penumbra=Math.max(Math.abs(u-.264)-b.w*.5-.15,Math.abs(v-.18)-b.d*.5-.08);
     const occ=1-.46*Math.exp(-4.55*Math.sqrt(dx*dx+dz*dz))-.24*clamp((.208-penumbra)*4.5);
     const c=k+(roof?2:0);bytes[c]=Math.min(bytes[c],Math.round(255*occ));
     if(!roof&&b.key!=='well')bytes[k+3]=Math.min(bytes[k+3],Math.round(255*occ));
     if(!roof&&occ<.94)bytes[k+1]*=occ**2
    }
   }
  }
  const map=new T.DataTexture(bytes,W,D);map.magFilter=T.LinearFilter;map.minFilter=T.LinearFilter;map.needsUpdate=true;
  return map
 }
 function shade(hex){
  if(!swatches.has(hex)){
   const c=new T.Color(hex);
   const pack=v=>Math.round(Math.sqrt(clamp(v))*255);
   swatches.set(hex,[pack(c.r),pack(c.g),pack(c.b)])
  }
  return swatches.get(hex)
 }
 const lampColor=new Set([0xfff8c6,0xffffd5]);
 const stamp=interiorSigns();
 function batch(h,node,base){
  const pos=[],finish=[],index=[],labels=[],uv=[],letterIndex=[];
  function point(x,y,z,paint,style){
   const c=shade(paint);pos.push(x,y,z);finish.push(c[0],c[1],c[2],style)
  }
  function box(x,y,z,w,height,depth,paint,style=0,yaw=0){
   if(Math.min(w,height,depth)<.00001)return;
   const j=pos.length/3,c=Math.cos(yaw),s=Math.sin(yaw);
   for(const b of [-height*.5,height*.5])for(const f of [-depth*.5,depth*.5])for(const a of [-w*.5,w*.5])
    point(x+c*a+s*f,y+b,z-s*a+c*f,paint,style);
   for(const k of prismIndex)index.push(j+k)
  }
  function ramp(b,detail=false){
   const run=b.w/TREADS,dir=Math.sign(b.slope);
   for(let j=0;j<TREADS;j++){
    const u=treadMid(b,j),sy=treadTop(b,j),lo=treadBottom(b,j);
    box(u,(sy+lo)/2,b.z,run,sy-lo,b.d,0x899ea6);
    if(detail){
     box(u,sy-.021,b.z,run-.003,.045,b.d-.004,ivory);
     box(u-dir*run*.414,sy-.001,b.z,.049,.008,b.d-.072,j%6===0?brass:steel)
    }
   }
  }
  function prefab(key,x,y,z,w,d,height,angle=0,tones=null){
   const [dim,vertices,ix]=kit[key],start=pos.length/3;
   const c=Math.cos(angle),s=Math.sin(angle);
   const sx=w/dim[0]*.0001,sy=height/dim[2]*.0001,sz=d/dim[1]*.0001;
   for(let i=0;i<vertices.length;i+=4){
    const u=vertices[i]*sx,b=vertices[i+1]*sy,v=vertices[i+2]*sz,hex=vertices[i+3];
    point(x+c*u+s*v,y+b,z+c*v-s*u,tones?.[hex]??hex,lampColor.has(hex)?3:5)
   }
   for(const i of ix)index.push(i+start)
  }
  function label(key,x,y,z,w,d,angle=0){
   const [a,b,u,v]=stamp.coords.get(key);
   const k=labels.length/3,c=Math.cos(angle),s=Math.sin(angle);
   for(const [i,j] of [[0,0],[1,0],[1,1],[0,1]]){
    labels.push(x+c*(i-.5)*w,y+(j-.5)*d,z-s*(i-.5)*w);
    uv.push(a+u*i,b+v*j)
   }
   letterIndex.push(k,k+1,k+2,k,k+2,k+3)
  }
  function end(){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   g.setAttribute('finish',new T.Uint8BufferAttribute(finish,4,true));
   g.setIndex(index);g.computeBoundingSphere();
   const m=new T.Mesh(g,h.surface);m.castShadow=base;m.receiveShadow=false;
   m.name=h.title+(base?' / Envelope':' / Furniture');node.add(m);
   if(letterIndex.length){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(labels,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setIndex(letterIndex);
    const signs=new T.Mesh(geometry,stamp.material);signs.name='Directory';node.add(signs)
   }
  }
  return {box,ramp,prefab,label,end}
 }
 const prismIndex=[0,1,3,0,3,2,4,6,7,4,7,5,0,4,5,0,5,1,2,3,7,2,7,6,0,2,6,0,6,4,1,5,7,1,7,3];
 function schoolFinishes(h){
  if(!h.id)return [0xe4e3d7,0xa94c35];
  if(h.id===1)return [0xc36740,0xe4e8de];
  if(h.id===2)return [0x763626,0x924733];
  if(h.id===13)return [0xd8dfe4,0x9aaabe];
  if(h.id===14)return [0xaf4230,0xdbe5e7];
  if(h.kind==='dorm'){
   if(h.id>=30)return [0xe6bd79,0xf0d99a];
   return [0xd4d8d7,0xe3e6e1]
  }
  if([3,4,5,6,7,8,10,11,12,13,14,16].includes(h.id))return [0xd7dbd8,0xe3e4da];
  if(h.id===15)return [0xac5336,0x994832];
  return [0x984730,0xddd5bf]
 }
 // The structural bays are shared across both display distances. Fine
 // mullions and accent lines stay inside the supporting solid.
 const projections=new Set(['awning','balcony','rail','fin']);
 function facadePart(h,b,box,near){
  const {x,z,w,d,t,key}=b,H=t-b.b,Y=t-H*.5;
  const west=[2,9,15].includes(h.id),tower=h.id>=30,glass=h.id===25||h.id===13;
  const cream=0xf1efdf;
  if(key==='fin'){
   const brick=h.id===2?0x79362c:0xa54530;
   const face=glass?(h.id===25?0xe9e3d1:0x497797):west?brick:tower?0xe4ab6f:0xd7dfdc;
   box(x,Y,z,w,H,d,face,west?1:0);
   if(near||glass){
    box(x+w*.29,Y,z+d/2+.004,w*.16,H-.016,.013,glass?0xe6c59c:0xabbbb9);
    if(west)box(x,Y+H*.42,z+d/2+.012,w,.12,.026,0xece3d4)
   }
  }else if(key==='rail'){
   const tint=tower?0xb16539:h.id===25?0x4b748d:0x7c969e;
   box(x,Y,z,w,H,d,tint);
   box(x,t-.037,z,w,.074,d+.032,tower?0xffdeab:cream);
   if(near)for(let u=-w/2+.1;u<w/2;u+=1.47)box(u,Y,z+d/2,w<12?.054:.085,H,.028,cream)
  }else if(key==='balcony'){
   box(x,Y,z,w,H,d,tower?0xe6bb87:0xd5d8d0);
   if(near)box(x,Y,z+d/2,w,.068,.013,0x8a9ea1)
  }else{
   box(x,Y,z,w,H,d,h.id===2?0xece2c5:cream);
   box(x,Y-.012,z+d/2,w,.066,.021,brass)
  }
 }
 function glazing(h,b,box,near){
  const {x,z,w,d}=b,axis=w<d,span=axis?d:w;
  const strip=(dy,size,color,depth,off=0,width=span,style=0)=>{
   box(x+(axis?0:off),b.b+dy,z+(axis?off:0),axis?depth:width,size,axis?width:depth,color,style)
  };
  const [cladding]=schoolFinishes(h),lib=h.kind==='library';
  const wall=h.id===25||h.id===13,tower=h.id>29;
  const glass=h.id===25?0x527787:h.id===2?0x445e6d:lib?0x2a6381:tower?0x304f65:0x3b617c;
  strip(.563,1.126,wall?0x476483:cladding,.235,0,span,wall?6:1);
  strip(3.098,.524,lib?earth:wall?0x436278:paper,.239);
  strip(1.981,1.71,glass,.179,0,span,6);
  strip(2.42,.063,ivory,.217);
  strip(1.98,1.716,tower?sand:0xb5c4c6,.211,0,.072);
  if(wall)for(const s of [-1,1])strip(1.68,3.36,s>0?0xecd6ac:0xbbccce,.24,s*span*.36,.057);
  if(near){
   for(const a of [1.131,2.833])strip(a,.073,ivory,.221);
   for(const s of [-1,1])strip(1.982,1.715,steel,.199,s*(span/2-.032),.068)
  }
 }
 function frontage(h,box,near){
  if(h.id===1)return;
  const {id,X,Z,w,d,count,roof}=h,dorm=h.kind==='dorm';
  const white=0xe8e7de,west=id===2||id===9||id===15;
  const accent=id===2?0x773a31:id===11?0x3f6b91:id===13||id===25?0x4c6d83:0xa04533;
  const crown=id===16?0xb66c52:west?0xd6d1c9:0xd3d8d6;
  for(const sign of [-1,1]){
   box(0,roof+.601,sign*(Z+.04),w+.09,.119,.27,crown);
   if(!h.attached){
    box(sign*(X+.01),roof+.54,0,.206,.168,d+.1,white);
    for(let n=1;n<count;n++)box(sign*(X+.036),levelY(n)-.14,0,.086,.16,d+.17,accent)
   }
  }
  // Horizontal masonry is confined to the floor slab and the sill. Keep
  // the ground-level entry clear and never bridge an open bay with trim.
  for(let n=0;n<count;n++){
   const y=levelY(n);
   if(n&&!dorm){
    box(0,y-.132,Z+.067,w+.06,.144,.182,white);
    if(west||id===13)box(0,y+.319,Z+.03,w-.36,.515,.101,accent,1)
   }
   if(id===0||id===4||id===11||id===16){
    box(0,y+3.33,Z+.063,w+.035,.191,.181,0xdde1db);
    box(0,y+3.243,Z+.158,w+.03,.08,.044,accent)
   }
  }
  if(!near){
   const front=frontZ(h,0);
   box(0,4.76,front+(id===2?.383:.225),Math.min(w*.72,6.41),.72,.435,0x243f4c)
  }
 }
 function distantHouse(h,node){
  const {box,ramp,end}=batch(h,node,true);
  const lib=h.kind==='library',dorm=h.kind==='dorm',main=h.source===2;
  const [facade,frame]=schoolFinishes(h);
  const colors={sill:main?peach:facade,buttress:facade,spine:0x618a8d,divider:0xb6beb4,
   slab:0xd9c6ab,roof:0xc7cdd1,rim:paper,rear:facade,well:teal,desk:oak,study:woodColor,plant:steel,
   shelves:0x875039,console:oak,index:midnight,bunk:teal,locker:midnight,lowbed:teal};
  const style={slab:2,roof:2,sill:1,buttress:1,rear:1};
  for(const b of planOf(h).all){
   if(b.key==='stair'){ramp(b);continue}
   if(b.key==='glazing'){glazing(h,b,box,false);continue}
   if(projections.has(b.key)){facadePart(h,b,box,false);continue}
   box(b.x,(b.t+b.b)*.5,b.z,b.w,b.t-b.b,b.d,colors[b.key]||frame,style[b.key]||0)
  }
  for(let n=0;n<h.count;n++){
   for(const side of [-1,1]){
    if(main&&side===1)continue;
    const y=n*LEVEL+1,q=side*(h.Z+.036);
    box(0,y+3.435,q,h.w+.06,.245,.229,0xe8e8df);
    box(0,y+3.233,q,h.w+.05,.085,.187,h.id===2?0xf6f4ea:0x9b654b);
   }
  }
  frontage(h,box,false);
  end()
 }
 function architecture(h,node){
  const {X,Z,w,d,count,kind,source,ramps}=h,lib=kind==='library',dorm=kind==='dorm',main=source===2;
  const [cladding,frame]=schoolFinishes(h);
  const lobby=lib?0x206564:dorm?0x236581:0x2a676e;
  const {box,ramp,label,end}=batch(h,node,true);
  const props=[];
  for(const f of planOf(h).floors){
   const {y,n,top}=f,theme=n&&!top?floorPaint[n]:lobby;
   for(const b of f.parts){
    const {key,x,z,w,d}=b,H=b.t-b.b,Y=b.b+H*.5;
    if(key==='stair'){
     ramp(b,true)
    }else if(projections.has(key)){
     facadePart(h,b,box,true)
    }else if(key==='slab'||key==='roof'){
     box(x,Y,z,w,H,d,key==='roof'?0xb3bfc1:lib?0xe4ceae:dorm?0xbfcfd4:0xdecdb1,2)
    }else if(key==='buttress'){
     box(x,Y,z,w,H,d,cladding,1);
     if(w>d)for(const s of [-.27,0,.27])box(x+w*s,Y,z,.059,H,d+.131,lib?0x8e2c20:frame);
     else for(const s of [-.26,.26])box(x,Y,z+d*s,w+.113,H,.086,frame)
    }else if(key==='glazing'){
     glazing(h,b,box,true)
    }else if(key==='spine'||key==='divider'||key==='rear'){
     box(x,Y,z,w,H,d,key==='rear'?cladding:paper,key==='rear'?1:0);
     box(x,y+.545,z,w+.039,1.09,d+.039,theme);
     box(x,y+1.087,z,w+.049,.057,d+.049,brass);
     box(x,y+.079,z,w+.051,.158,d+.051,midnight)
    }else if(['pier','sill','portal','cap','rim','well','column'].includes(key)){
     const stone=key==='pier'||key==='cap'||key==='column'||key==='portal';
     box(x,Y,z,w,H,d,stone?frame:key==='well'?theme:key==='rim'?paper:main?peach:cladding,stone||key==='well'?0:1);
     if(['rim','well','sill'].includes(key)){
      box(x,b.t-.045,z,w+.085,.091,d+.085,key==='well'?brass:ivory);
      if(key==='sill')box(x,b.b+.084,z,w+.033,.16,d+.033,brown)
     }
    }else props.push(b)
   }
   // Dark reveals distinguish the open windows from the pale stone mullions.
   for(const a of f.apertures){
    const {axis,sign,at,fixed,width,door}=a,lintel=door?2.82:OPEN,base=door?0:SILL;
    const pane=(u,v,sx,sy,paint,thick=.24,dist=0)=>{
     const p=fixed+dist*sign;
     box(axis?p:u,y+v,axis?u:p,axis?thick:sx,sy,axis?sx:thick,paint)
    };
    for(const s of [-1,1])pane(at+s*(width*.5+.04),(lintel+base)*.5,.079,lintel-base,door?theme:midnight,.286);
    pane(at,lintel+.049,width+.182,.096,door?brass:midnight,.294);
    if(!door){
     pane(at,SILL-.075,width,.122,dorm?steel:midnight,.265);
     pane(at,SILL-.031,width*.47,.044,sky,.339,0);
     pane(at,SILL-.079,.194,.151,sky,.34,0)
    }
    if(door){
     pane(at,2.96,width+.36,.193,theme,1.03,.32);
     pane(at,2.857,width+.14,.028,sky,.12,.69)
    }
   }
   if(!top){
    const band=main?peach:lib?0x8b3d32:dorm?brown:earth;
    for(const s of [-1,1]){
     box(s*(X+.066),y+3.39,0,.216,.276,d+.32,frame);
     if(s===1&&h.front.length)continue;
     box(0,y+3.415,s*(Z+.058),w+.24,.235,.229,frame);
     box(0,y+3.228,s*(Z+.058),w+.22,.128,.245,band)
    }
    // Red masonry with white sun screens, deep blue reveals and open bays.
    if(h.front.length){
     // The gallery plates step with each bay. A continuous tangent band
     // softens their corners and shades the lower edge of the outer wall.
     for(const [i,b] of h.front.entries()){
      const angle=-Math.atan((main?3.708:-4.24)*b.x/(X*X));
      const extension=.23+Math.abs(Math.tan(angle))*.5*b.w;
      const v=Z+b.reach;
      box(b.x,y+3.439,v+.41*extension,b.w,.159,1.29*extension,frame);
      box(b.x,y+3.412,v+extension,b.w/Math.cos(angle)+.044,.265,.176,main?frame:0x9f3529,0,angle);
      box(b.x,y+3.242,v+extension,b.w/Math.cos(angle)+.061,.084,.205,main?peach:sand,0,angle);
      if(!n||i>0&&i<h.front.length-1){
       for(const side of [-1,1]){
        const u=b.x+side*(b.w*.5-.099);
        box(u,y+1.653,v+.027,.123,3.29,.145,main?paper:0x782f24);
        box(u,y+.368,v+.073,.161,.735,.157,main?peach:earth)
       }
      }
      if(main&&n>0&&Math.abs(b.x)<3.5){
       for(const s of [-1,1])box(b.x+s*1.264,y+1.734,v+.062,.161,3.26,.208,midnight);
       box(b.x,y+.486,v+.067,b.w-.33,.983,.182,midnight);
       if(n===2&&i===6)label('crest',0,y+.545,v+.164,2.7,.77)
      }
      if(lib&&Math.abs(b.x)>6.1){
       const s=Math.sign(b.x);
       for(let k=-2;k<=2;k++)box(b.x+k*.323,y+1.575,v+.163,.139,3.146,.36,0x913322,0,s*.16)
      }
     }
    }
    for(const r of ramps){
     const track=r.sign>0?'upLeft':'upRight';
     label(track,r.x,y+2.02,h.inner+.089,3.39,.85);

     for(const side of [-1,1]){
      const x=r.x+side*(r.length*.5-.69);
      label(n+'level',x,y+1.86,-Z+.227,1.51,.605)
     }
    }
    if(!n){
     const gate=lib?5.62:Math.min(w*.72,6.41),front=frontZ(h,0);
     const face=front+(h.id===2?.655:.49);
     box(0,y+3.76,face-.239,gate,.72,.435,midnight);
     label('door'+h.id,0,y+3.76,face,Math.min(4.24,gate-.14),.678);
     box(0,y+.005,front+.651,2.315,.018,1.307,theme);
     for(const s of [-1,1])box(s*1.075,y+.015,front+.669,.062,.011,1.339,sun)
    }
   }else{
    for(const r of ramps)label('roof',r.x,y+.361,h.inner+.089,2.29,.49);
    if(!h.front.length)box(0,y+.56,Z+.009,w+.22,.185,.369,frame);
    if(lib){
     label('roof',0,y+.34,h.fore+.116,2.46,.51)
    }
   }
  }
  frontage(h,box,true);
  end();return props
 }
 function furniture(h,f,items,node,fine){
  const {box,label,prefab,end}=batch(h,node,false),{X,Z,w,d,kind,inner,ramps,lane}=h,{y,n,top}=f;
  const lib=kind==='library',dorm=kind==='dorm';
  for(const b of items){
   const {x,z,key,w,d}=b,H=b.t-b.b;
   if(!fine){
    box(x,b.b+H*.5,z,w,H,d,({desk:oak,study:woodColor,plant:steel,shelves:brown,console:oak,index:midnight,bunk:teal,locker:midnight,lowbed:teal})[key]||paper);
    continue
   }

   const turn=key==='lowbed';
   const pick=(h.id*5+17+n*7+Math.floor(x+X)+Math.round(z*2))%6;
   const tint=turn||key==='bunk'?quilts[pick]:key==='desk'?chairs[(n+h.id)%3]:null;
   prefab(key,x,b.b,z,turn?d:w,turn?w:d,H,turn?pi/2:key==='index'||key==='console'?pi:0,tint);
   if(key==='bunk'){
    // A folded blanket stays inside the silhouette of the top rail.
    box(x,y+1.776,z-.818,.874,.052,.297,ivory);
    for(const u of [-.29,.29])box(x+u,y+1.806,z-.818,.061,.01,.297,quilts[pick][0x187580])
   }
   if(key==='desk'||key==='study'){
    const bX=x+w*.32,bZ=z+.046;
    if(pick%3===0){
     box(bX,y+.872,bZ,.12,.12,.111,teal);
     for(let i=-1;i<2;i++)box(bX+i*.024,y+.931,bZ+i*.015,.012,.11+i*.034,.013,i===1?peach:brass)
    }else if(pick%3===1){
     for(let j=0;j<3;j++)box(bX,y+.835+j*.029,bZ,.225,.028,.314,[peach,ivory,teal][j],.14*(j-1))
    }
   }
   if(key==='shelves'){
    label('shelf'+(Math.round((Math.abs(x)-4.06)/1.89)+n+(x<0?1:0))%4,x,y+1.77,z+d/2+.019,.51,.39);
    label('shelf'+(Math.round((Math.abs(x)-4.06)/1.89)+n+(x<0?1:0))%4,x,y+1.77,z-d/2-.019,.51,.39,pi)
   }
  }
  if(!fine){end();return}
  if(!top){
   for(const r of ramps){
    // The painted edge marks both landings. The grade of each baluster
    // follows the same signed flight as collision and navigation.
    for(const side of [-1,1]){
     const u=side<0?r.low:r.high;
     box(u,y+.013,r.z,1.21,.019,1.86,0xb5b5a6);
     for(let j=0;j<5;j++)box(u+(j-2)*.16,y+.025,r.z,.087,.019,1.54,brass)
    }
    for(let j=0;j<19;j++){
     const u=r.start+r.sign*r.length*(j+.5)/19;
     const rise=(j+.5)*LEVEL/19;
     const sz=r.length/19+.018;
     box(u,y+rise+.914,inner-.166,sz,.247,.113,brass);
     box(u,y+rise+.876,inner-.219,sz,.192,.027,ivory,3)
    }
    const badge=r.x+(r.length*.5-.628)*r.sign;
    label(n+'level',badge,y+2.024,inner+.103,1.088,.554);
    // A landing number faces the arriving player, away from the doorway.
    if(!h.wide||r.sign===1){
     const high=h.wide?0:r.high+.537;
     box(high,y+3.084,r.z,.092,.557,1.456,midnight);
     for(const s of [-1,1])label(n+'level',high+.05*s,y+3.084,r.z,1.388,.485,s*pi*.5)
    }
    for(let j=-1;j<=1;j++){
     box(r.x+j*1.353,y+.35,inner+.113,1.159,.325,.046,j===0?teal:0x175459);
     box(r.x+j*1.353,y+.51,inner+.141,.875,.038,.032,sky,3)
    }
   }
   for(const j of [-1,1])box(0,y+.008,lane+j*.865,w-.21,.013,.033,n?floorPaint[n]:lib?brass:teal);
   const rows=Math.max(1,Math.floor(w/4.4)),unit=w/rows;
   for(let i=0;i<rows;i++){
    const u=-X+(i+.5)*unit;
    prefab('light',u,y+3.181,lane,1.79,.452,.173);
    if(Z-lane>4.72)prefab('light',u,y+3.181,Z-2.29,1.79,.453,.173,pi*.5)
   }
   for(const b of f.parts){
    if(b.key==='divider'&&b.w>1.32){
     const x=b.x,z=b.z+.113,w=Math.min(3.51,b.w-.12);
     const theme=(h.id+n+Math.floor(X+x))%6;
     if(!dorm){
      box(x,y+1.948,z,w,1.429,.041,brown);
      label('chalk'+theme,x,y+1.946,z+.024,w-.054,1.35);
      box(x,y+1.219,z+.045,w+.043,.054,.12,oak);
      box(x+.27,y+1.258,z+.068,.139,.021,.024,ivory)
     }else{
      const sw=Math.min(1.87,w-.12);
      box(x,y+1.866,z,sw,.913,.044,brown);
      box(x,y+1.866,z+.026,sw-.066,.844,.016,0xb99365);
      label('room'+(theme%3),x,y+2.111,z+.041,sw*.88,.287);
      for(const j of [-1,0,1]){
       const u=x+sw*j*.296;
       box(u,y+1.705+j*.026,z+.044,sw*.249,.374,.012,[0xffe5b0,0xfffced,0xa1d2d4][j+1]);
       box(u,y+1.858+j*.026,z+.055,.046,.046,.019,peach);
       for(let l=0;l<3;l++)box(u-.017*l,y+1.789-l*.077+j*.026,z+.056,sw*(.177-l*.024),.018,.01,steel)
      }
     }
     label((dorm?'room':'course')+theme%3,x,y+1.751,b.z-.11,1.07,.54,pi)
    }
   }
   if(lib){
    for(const s of [-1,1]){
     prefab('halo',s*1.704,y+2.777,Z-3.05,1.76,1.76,.568);
     for(const a of f.apertures){
      if(a.axis||a.sign<0||a.door||Math.sign(a.at)!==s)continue;
      prefab('arc',a.at,y-.016,a.fixed+.267,a.width+.29,1.02,.642)
     }
    }
    if(!n)prefab('crest',-2.32,y+3.318,h.fore+.624,.89,.23,.59)
   }
   if(!lib&&Z-lane>3.89){
    const count=Math.max(1,Math.floor((X-.3)/4.35));
    for(const s of [-1,1])for(let j=0;j<count;j++){
     const x=s*(.3+(j+.5)*(X-.3)/count);
     const depth=Z-lane-1.612;
     if(depth>1)box(x,y+.007,(Z+lane+1.077)/2,Math.max(2.22,(X-.3)/count-.295),.012,depth,dorm?0x96afb3:0xe2c9a6,2)
    }
   }
  }
  end()
 }
 const woodColor=0xcb9561;
 const quilts=[[0x1a8089,0x335f78],[0xa74635,0x1f4d59],[0x48639a,0x375d58],[0xbe5f39,0x704a5b],[0x437567,0x30548d],[0x6a5a89,0x924c41]]
  .map(([a,b])=>({0x187580:a,0x2f5776:b,0x50c4b4:0xffde8c}));
 const chairs=[null,{0x187580:0x375e83,0x2f5776:0x283e62},{0x187580:0x935241,0x2f5776:0x6c3f39}];
 // The paving under the curved school facade echoes the
 // semicircular paving of the public campus overview.
 for(const h of buildings){
  const node=group(shell);
  h.display=node;
  node.position.set(h.x,0,h.z);node.rotation.y=h.yaw;
  h.surface=shader.clone();h.surface.uniforms.halfSize.value.set(h.X,h.Z);
  h.surface.uniforms.attic.value=h.roof;h.surface.uniforms.exposure.value=bake(h);
  const proxy=group(node);
  distantHouse(h,proxy);
  catalog.push({h,node,proxy,floors:null})
 }
 function nearHouse(b){
  const {h,node}=b;
  b.recent=performance.now();
  const local=b.close=group(node);
  const items=architecture(h,local);
  b.floors=planOf(h).floors.map(f=>{
   const rough=group(local),props=items.filter(b=>b.n===f.n);
   furniture(h,f,props,rough,false);
   return {data:f,props,rough,detail:null,last:0}
  });
  gpu.shadowMap.needsUpdate=true
 }
 // The full-detail shell is manufactured on the first visit. Free its
 // private batches after a long move and keep the lightweight proxy intact.
 function releaseInterior(b){
  b.close.traverse(m=>{if(m.geometry)m.geometry.dispose()});
  b.node.remove(b.close);b.close=null;b.floors=null
 }
 const load=()=>{retry=Infinity;fixtureLibrary().then(data=>{kit=data}).catch(()=>{retry=performance.now()+4200})};
 load();
 let lastX=Infinity,lastZ=0,lastY=0,more=false,empty=true,lastZoom=0;
 return ()=>{
  if(!kit&&performance.now()>retry)load();
  const {x,y,z}=cam.position,now=performance.now();
  const zoom=cam.fov<45?1:0;
  if(!empty&&!more&&lastZoom===zoom&&Math.abs(x-lastX)+Math.abs(z-lastZ)+Math.abs(y-lastY)<.51)return;
  lastX=x;lastY=y;lastZ=z;lastZoom=zoom;
  const planned=[];more=false;
  const here=buildingAt(x,z,.15),inside=here&&y<here.roof-.21;
  const farRadius=(compactGraphics?27:39)*(inside&&!zoom?.69:1);
  const furnitureRange=compactGraphics?237:480;
  for(const b of catalog){
   const {h,node}=b;
   const [u,v]=inHouse(h,x,z);
   const d2=Math.max(0,Math.abs(u)-h.X)**2+Math.max(0,-v-h.Z,v-h.fore)**2;
   const radius=(farRadius+(h.front.length?8:0))*(zoom?1.68:1);
   const nearShell=d2<(radius+(b.proxy.visible?0:4))**2;
   b.proxy.visible=!nearShell;
   if(nearShell&&!b.floors)nearHouse(b);
   if(nearShell)b.recent=now;
   if(b.close){
    b.close.visible=nearShell;
    if(!nearShell&&d2>(compactGraphics?12544:50625)&&now-b.recent>(compactGraphics?2250:7000)){
     releaseInterior(b);continue
    }
   }
   if(!b.floors||!kit)continue;
   for(const layer of b.floors){
    const distance=d2+((y-layer.data.y-1.68)*2.17)**2;
    // Lower detail behind solid decks and in the next building.
    // Keep full detail through the atrium and for a magnified view.
    const remote=inside&&h!==here&&!zoom;
    const behind=inside&&h===here&&h.kind!=='library'&&Math.abs(y-layer.data.y-1.68)>6.12;
    const near=nearShell&&!behind&&distance<furnitureRange*(remote?.237:zoom?1.68:1);
    if(near&&!layer.detail)planned.push({distance,layer,h,node});
    if(layer.detail){
     layer.detail.visible=near;layer.rough.visible=!near;
     if(near)layer.last=now;
     else if(distance>1900&&now-layer.last>6000){
      layer.detail.traverse(m=>{if(m.geometry)m.geometry.dispose()});
      node.remove(layer.detail);layer.detail=null
     }
    }
   }
  }
  planned.sort((a,b)=>a.distance-b.distance);
  for(let i=0;i<planned.length;i++){
   if(i>=3&&planned[i].distance>8){more=true;break}
   const {layer,h,node}=planned[i];layer.detail=group(node);
   furniture(h,layer.data,layer.props,layer.detail,true);
   layer.rough.visible=false;layer.last=now
  }
  empty=!kit
 }
}

// The wayfinding system uses a single type atlas. No runtime font or
// external asset is needed to draw room names, floor indices or boards.
const floorPaint=[0x17585a,0x245983,0x964531,0x604670,0x426348,0x344378,0x844125];
function interiorSigns(){
 const surface=document.createElement('canvas'),c=surface.getContext('2d');
 const w=452,h=128,cols=5,rows=14,coords=new Map();
 const density=compactGraphics?.5:1;
 surface.width=w*cols*density;surface.height=rows*h*density;
 function tile(key,bg){
  const i=coords.size,x=i%cols*w,y=Math.floor(i/cols)*h;
  c.setTransform(density,0,0,density,x*density,y*density);c.fillStyle=bg;c.fillRect(0,0,w,h);
  c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff8df';
  coords.set(key,[(x+2)/(w*cols),1-(y+h-2)/(h*rows),(w-4)/(w*cols),(h-4)/(h*rows)])
 }
 const font=(size,weight=800)=>c.font=weight+' '+size+'px "Microsoft YaHei",sans-serif';
 for(const b of buildings){
  tile('door'+b.id,b.kind==='library'?'#8d3326':b.kind==='dorm'?'#164969':'#17394b');
  font(72);c.fillText(b.title,226,66,419);
  c.fillStyle='#f8ca75';c.fillRect(13,9,426,3);c.fillRect(13,116,426,3)
 }
 tile('crest','#163546');font(63);c.fillStyle='#ffebbc';c.fillText('鹤鸣风光',226,66,418);
 for(const [i,color] of floorPaint.entries()){
  tile(i+'level','#'+color.toString(16).padStart(6,'0'));font(99,900);c.fillText(String(i+1).padStart(2,'0')+' F',226,67,398);
  c.fillStyle='#ffdb89';for(let j=0;j<=i;j++)c.fillRect(26+j*17,113,12,7)
 }
 for(const [id,title] of [['upRight','楼梯  ↗  上楼'],['upLeft','上楼  ↖  楼梯'],['roof','天台   /   ROOF']]){
  tile(id,'#17595e');font(63);c.fillText(title,226,66,415);c.fillStyle='#f7c858';c.fillRect(12,111,430,6)
 }
 for(let i=0;i<4;i++){
  tile('shelf'+i,'#205051');font(83);c.fillText(['文 学','经 济','艺 术','科 技'][i],226,67,405)
 }
 for(let i=0;i<3;i++){
  tile('room'+i,'#17626d');font(70);c.fillText(['松 风','听 雨','追 光'][i],226,66);
  tile('course'+i,'#1e485b');font(72);c.fillText(['阶梯教室','研讨室','自习室'][i],226,66);
  }
 const titles=['函数与图像','数字逻辑','星环研究社','数据结构','计算机网络','操作系统'];
 const examples=['y = sin x','A ∧ B','W B U','O(log n)','TCP / IP','P → V'];
 for(let i=0;i<titles.length;i++){
  tile('chalk'+i,i%2?'#153f42':'#164c43');font(28,600);c.fillText(titles[i],223,27);
  c.lineWidth=2;c.strokeStyle='#b2d4ba';c.beginPath();c.moveTo(32,50);c.lineTo(412,50);c.stroke();
  font(28,500);c.fillStyle='#ffe394';c.fillText(examples[i],305,87);
  if(i>=3){
   c.strokeStyle='#dfefe8';
   if(i===3){
    c.beginPath();c.moveTo(64,106);c.lineTo(122,66);c.lineTo(180,106);c.stroke();
    for(const [x,y] of [[64,106],[122,66],[180,106]]){c.beginPath();c.arc(x,y,8,0,pi*2);c.fill()}
   }else for(let j=0;j<4;j++)c.strokeRect(45+j*36,69+(i===5?j%2*12:0),31,31);
   continue
  }
  c.beginPath();for(let j=0;j<153;j++)c.lineTo(49+j,86+20*(i===0?Math.sin(j*.057):i===1?Math.sign(Math.cos(j*.075)):Math.cos(j*.112)*Math.sin(j*.019)));
  c.stroke()
 }
 const texture=new T.CanvasTexture(surface);texture.colorSpace=T.SRGBColorSpace;
 texture.anisotropy=Math.min(4,gpu.capabilities.getMaxAnisotropy());
 return {coords,material:new T.MeshBasicMaterial({map:texture,toneMapped:false})}
}
