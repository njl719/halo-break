import {schoolPaving,pavingWindow} from '../client/paving.mjs';
// Ground and foliage for the campus. The survey view and the game share
// geometry, paving, vegetation and lighting. No map tiles are fetched.
function schoolGardens(root,extra,shade,water){
 const rate=Math.min(compactGraphics?1.25:touchMode?2.5:4,Math.floor(gpu.capabilities.maxTextureSize/1600));
 const canvas=schoolPaving(extra.paths,rate);
 // Reuse the vector surface under the map's collision and building layers.
 atlasState.surface=canvas;atlasState.model=null;
 if(atlas.open&&!survey.active)drawAtlas();
 const tile=new T.CanvasTexture(canvas);
 tile.flipY=false;tile.anisotropy=Math.min(6,gpu.capabilities.getMaxAnisotropy());
 const local=pavingWindow(extra.paths,compactGraphics?512:touchMode?768:1024);
 const stencil=new T.CanvasTexture(local.canvas),origin=new T.Vector2();
 stencil.flipY=false;stencil.anisotropy=tile.anisotropy;
 const light=new T.DataTexture(shade,720,1600,T.RedFormat);
 light.minFilter=T.LinearMipmapLinearFilter;light.magFilter=T.LinearFilter;
 light.generateMipmaps=true;light.needsUpdate=true;
 const turf=new T.ShaderMaterial({
  uniforms:{paths:{value:tile},closePaths:{value:stencil},origin:{value:origin},light:{value:light},time:water.uniforms.time},
  vertexShader:`varying vec2 pos; varying float depth; varying vec3 point;
  void main(){
    vec4 v=modelViewMatrix*vec4(position,1.);
    point=(modelMatrix*vec4(position,1.)).xyz;
    pos=point.xz-vec2(0.,-12.7);
    depth=projectionMatrix[3][3]>.5?0.:length(v.xyz);
    gl_Position=projectionMatrix*v;
  }`,
  fragmentShader:`uniform sampler2D paths,closePaths,light;uniform vec2 origin;uniform float time;
  varying float depth;varying vec2 pos;varying vec3 point;
  float hash(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
  float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
  }
  float grout(vec2 p){
    vec2 f=abs(fract(p-.5)-.5);
    vec2 grad=max(fwidth(p),vec2(.001));
    vec2 m=(1.-smoothstep(vec2(.17),vec2(.76),grad))*(1.-smoothstep(vec2(.0),grad+.024,f));
    return max(m.x,m.y);
  }
  void main(){
    vec2 uv=pos/vec2(720.,1600.)+.5;
    if(depth==0.&&(abs(pos.x)>360.||abs(pos.y)>800.))discard;
    vec3 col=texture2D(paths,uv).rgb;
    if(depth>0.){
      vec2 delta=pos-origin;
      float fade=1.-smoothstep(22.,31.5,max(abs(delta.x),abs(delta.y)));
      vec3 nearColor=texture2D(closePaths,delta/64.+.5).rgb;
      col=mix(col,nearColor,fade);
    }
    float ao=texture2D(light,uv).r;
    float broad=noise(pos*.27),fine=noise(pos*3.4);
    if(depth>0.){
      // Continue the visible shore and verge beyond the playable terrain.
      float side=smoothstep(296.,350.,abs(pos.x));
      float north=smoothstep(717.,798.,-pos.y);
      float south=smoothstep(616.,718.,pos.y);
      float shore=1.-smoothstep(-708.,-647.,pos.y+34.*sin(.012*pos.x));
      float outside=max(side,max(north,south));
      float r=min(abs(pos.y-160.),min(abs(pos.y+413.),abs(pos.y-563.)));
      float road=(1.-smoothstep(12.,14.,r))*(1.-smoothstep(365.,585.,abs(pos.x)));
      vec3 meadow=mix(vec3(.34,.48,.23),vec3(.52,.63,.34),noise(pos*.051));
      meadow=mix(meadow,vec3(.3,.32,.32),road);
      col=mix(col,mix(meadow,vec3(.14,.44,.55),shore),outside);
      ao=mix(ao,1.,outside);
    }
    float leaf=smoothstep(.05,.16,col.g-col.r)*smoothstep(.03,.16,col.g-col.b);
    float lake=step(col.r+.17,col.b)*step(col.r+.15,col.g);
    if(lake>.5){
      vec2 p=pos;
      float a=sin(p.y*3.8+time*.72+1.2*sin(.42*p.x+.2*p.y));
      float b=sin(p.x*1.92+1.5*sin(p.y*3.2+time*.39)+.39*time);
      float d=sin(p.y*8.+time+sin(p.x*1.4-p.y*.7));
      float glare=pow(max(a*b*d,0.),4.);
      float rim=pow(1.-abs(normalize(cameraPosition-point).y),3.2);
      col=mix(vec3(.086,.394,.462),vec3(.40,.77,.84),rim);
      col+=.019*a+.026*b+.014*d+glare*.33;
      col+=.053*noise(p*.074);
    }else{
      float v=smoothstep(.61,.73,col.g)*(1.-leaf);
      col*=1.-v*.145*grout(pos*vec2(.77,1.07));
      col*=1.+(broad-.5)*(.043+.19*leaf)+(fine-.5)*(.041+.21*leaf);
      col*=mix(vec3(1.),vec3(.81,.90,.72),leaf);
      col+=leaf*vec3(.004,.03,-.041)*noise(pos*.073);
      float grain=(hash(floor(pos*38.))-.5)*.08*(1.-smoothstep(.025,.24,fwidth(pos.x)));
      col+=grain;
    }
    col*=mix(vec3(.23,.37,.61),vec3(1.02,1.012,.99),ao);
    float dist=step(.001,depth)*distance(cameraPosition,point);
    float mist=1.-exp(-pow(dist*.00195,2.));
    vec3 sky=mix(vec3(.831,.89,.9),vec3(1.,.899,.701),smoothstep(525.,1120.,dist));
    gl_FragColor=vec4(mix(col,sky,mist),1.);
  }`
 });
 const g=new T.PlaneGeometry(4700,5200);g.rotateX(-Math.PI/2);
 const floor=new T.Mesh(g,turf);floor.position.y=1.006;floor.name='Campus surface';root.add(floor);
 floor.onBeforeRender=(renderer,scene,camera)=>{
  if(camera.isPerspectiveCamera&&local.update(camera.position.x,camera.position.z+12.7,origin)){
   stencil.needsUpdate=true;turf.uniformsNeedUpdate=true
  }
 };
 const collar=new T.Mesh(new T.PlaneGeometry(3600,3600),new T.MeshBasicMaterial({color:0xe1e8ea}));
 collar.rotation.x=-Math.PI*.5;collar.position.y=.963;root.add(collar);
 const horizon=schoolHorizon(root,water.uniforms.time);
 plantSchool(root,extra.trees,water.uniforms.time);
 return horizon;
}
function plantSchool(root,trees,clock){
 const tint=[0x547d2e,0x759829,0x34794c,0x98b438,0xca8c2e,0x478338,0xa85430];
 const bark=new T.MeshLambertMaterial({color:0x66503b});
 const branch=new T.CylinderGeometry(.11,.22,1,compactGraphics?5:8,1,true);
 // Four overlapping clusters form an asymmetric crown at the same
 // triangle count as a single subdivided icosahedron.
 const crown=new T.BufferGeometry();
 const seed=new T.IcosahedronGeometry(1,0),xyz=[],normals=[];
 const clusters=compactGraphics?[[0,.06,0,.97,.94]]:[
  [.03,.42,.012,.793,.767],[-.436,-.029,.21,.739,.712],
  [.371,-.083,.288,.693,.728],[.054,-.193,-.461,.77,.706]
 ];
 if(!compactGraphics){
  for(const [x,y,z,d,e] of clusters){
   const p=seed.attributes.position;
   for(let j=0;j<p.count;j++){
    const a=p.getX(j),b=p.getY(j),c=p.getZ(j);
    xyz.push(x+a*d,y+b*e,z+c*d);normals.push(a,b,c)
   }
  }
 }else{
  xyz.push(...seed.attributes.position.array);normals.push(...seed.attributes.normal.array)
 }
 crown.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 crown.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
 seed.dispose();
 const leaves=new T.ShaderMaterial({uniforms:{time:clock},
 vertexShader:`uniform float time;varying vec3 toEye,vd;varying vec3 tint;varying float dist;varying float cap;
 void main(){
   vec3 p=position;
   float seed=dot(instanceMatrix[3].xz,vec2(.1418,.8465));
   float r=sin(7.14*p.x+seed+3.1*p.y)*cos(p.z*4.2+.24*seed);
   p*=1.+.134*r;
   p.x+=p.y*.123*sin(seed*2.12);
   vec4 w=instanceMatrix*vec4(p,1.);
   w.x+=.113*sin(time*.71+seed*.76+.63*p.y)*(.6+.4*p.y);
   vec4 v=modelViewMatrix*w;
   toEye=v.xyz;
   tint=instanceColor*(1.08+.156*p.y);
   vd=normalize(mat3(instanceMatrix)*(normal*.82+p*.53));cap=seed;
   dist=projectionMatrix[3][3]>.5?0.:length(v.xyz);gl_Position=projectionMatrix*v;
 }`,
 fragmentShader:`varying vec3 toEye,vd;varying vec3 tint;varying float dist,cap;
 void main(){
   // Soften a leaf cluster passing through the camera on a ledge jump.
   // A screen-space test leaves the orthographic survey and depth order intact.
   if(dist>0. && dot(toEye,toEye)<3.61){
     float gate=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
     if(gate>=smoothstep(.52,1.9,length(toEye)))discard;
   }
   vec3 n=normalize(vd);
   float sun=dot(n,normalize(vec3(.55,1.,.41)));
   vec3 color=tint*mix(vec3(.33,.48,.68),vec3(1.48,1.37,1.03),smoothstep(-.36,1.,sun))*(.82+.21*n.y);
   float clumps=sin(vd.x*15.+cap)*sin(14.*vd.z+8.*vd.y)+.54*sin(vd.z*30.+cap)*sin(vd.y*23.);
   float fine=sin(37.*vd.x+16.*vd.z-cap)*sin(49.*vd.y+cap);
   float detail=1.-smoothstep(.025,.146,length(fwidth(vd)));
   color*=1.+.234*clumps*(.43+.57*detail)+.156*fine*detail;
   color+=vec3(.092,.082,.019)*smoothstep(.26,1.,sun)*max(clumps+.31*fine*detail,0.);
   color+=vec3(.014,.019,.004)*smoothstep(-.74,.03,n.y);
   float mist=1.-exp(-pow(dist*.00195,2.));
   gl_FragColor=vec4(mix(color,vec3(.68,.78,.8),mist),1.);
   #include <colorspace_fragment>
 }`});
 const tr=new T.Object3D(),color=new T.Color(),buckets=new Map();
 for(const t of trees){
  const id=Math.floor(t[0]/185)*15+Math.floor(t[1]/190);
  if(!buckets.has(id))buckets.set(id,[]);
  buckets.get(id).push(t)
 }
 for(const list of buckets.values()){
  const stems=new T.InstancedMesh(branch,bark,list.length),heads=new T.InstancedMesh(crown,leaves,list.length);
  list.forEach(([x,q,r,h,i],k)=>{
   tr.position.set(x,1+h*.2675,q);tr.scale.set(r*.53,h*.535,r*.53);
   tr.rotation.y=x*1.17+q;tr.updateMatrix();stems.setMatrixAt(k,tr.matrix);
   tr.position.y=1+h*(h<3?.602:.664);tr.scale.set(r,h*(i===2?.392:.337),r*.98);tr.updateMatrix();
   heads.setMatrixAt(k,tr.matrix);heads.setColorAt(k,color.setHex(tint[i]).multiplyScalar(.86+.27*(k%6)/5))
  });
  stems.name='Garden trunks';heads.name='Garden canopy';root.add(stems,heads)
 }
}

// Decorative skyline outside the arena. Nothing here is a navigable landmark.
function schoolHorizon(root,clock){
 const district=group(root),blocks=[],trees=[];
 district.name='Distant landscape';
 let seed=82133;
 const random=()=>{seed=seed*16807%2147483647;return seed/2147483647};
 for(const sign of [-1,1]){
  for(let q=-668;q<906;q+=7){
   if(Math.min(Math.abs(q+413),Math.abs(q-160),Math.abs(q-563))<19)continue;
   for(const origin of [317,343]){
    const r=4+random()*4;
    trees.push([sign*(origin+random()*18),q,r,r*(1.39+random()*1.24),random()<.52?2:5])
   }
  }
  for(let q=-595;q<864;q+=47){
   if(Math.min(Math.abs(q+413),Math.abs(q-160),Math.abs(q-563))<36)continue;
   for(const row of [396,512]){
    const h=12+random()*(row===396?19:42);
    blocks.push([sign*(row+random()*62),q,21+random()*22,h,22+random()*19])
   }
  }
 }
 for(let x=-535;x<535;x+=8){
  const dist=1136+Math.sin(x*.024)*38;
  trees.push([x,dist-random()*21,8+random()*6,11+random()*14,2]);
  trees.push([x,753+random()*35,8+random()*8,16+random()*9,0]);
  if(random()<.15){
   blocks.push([x,899,36+random()*19,24+random()*39,27])
  }
 }
 const material=new T.ShaderMaterial({
  vertexShader:`varying vec3 p,local,shade;varying float dist;
  void main(){
   vec4 a=instanceMatrix*vec4(position,1.);
   vec4 v=modelViewMatrix*a;
   p=a.xyz;local=normal;dist=length(v.xyz);shade=instanceColor;
   gl_Position=projectionMatrix*v;
  }`,
  fragmentShader:`varying vec3 p,local,shade;varying float dist;
  void main(){
   float sx=abs(local.z)>.5?p.x:p.z;
   vec2 cell=fract(vec2(sx/3.42,p.y/3.68));
   float glass=step(.27,cell.x)*step(.4,cell.y)*(1.-abs(local.y));
   vec3 c=shade*mix(.7,1.,clamp(dot(local,vec3(.43,.88,.28)),0.,1.));
   c=mix(c,vec3(.37,.51,.574),glass*.72);
   c*=.77+.23*smoothstep(0.,23.,p.y);
   vec3 air=mix(vec3(.79,.86,.88),vec3(.97,.881,.701),smoothstep(490.,1100.,dist));
   gl_FragColor=vec4(mix(c,air,1.-.84*exp(-pow(dist*.00231,2.))),1.);
  }`
 });
 const row=new T.InstancedMesh(new T.BoxGeometry(),material,blocks.length);
 const tr=new T.Object3D();
 blocks.forEach(([x,z,w,h,d],i)=>{
  tr.position.set(x,1+h*.5,z);tr.scale.set(w,h,d);tr.updateMatrix();
  row.setMatrixAt(i,tr.matrix);row.setColorAt(i,new T.Color(.648+random()*.2,.714+random()*.13,.75+random()*.09))
 });
 district.add(row);
 // Overlapping low banks close the far side of the lake.
 const coords=[],colors=[],faces=[];
 for(let j=0;j<3;j++){
  let last=-1;
  for(let i=-144;i<=144;i++){
   const x=i*8;
   const z=-994-j*114+Math.sin(.017*x+j)*16+Math.cos(.011*x)*41;
   const y=(.55+.24*Math.sin(x*.024+j*6.81)+.2*Math.cos(x*.037+j*3.38))*(10+j*12);
   const n=coords.length/3;
   coords.push(x,-1,z+20,x,3.2+y*.53,z+6,x,4+y+random()*2.3,z);
   const col=new T.Color([0x456e61,0x64938c,0x91ada7][j]);
   for(const v of [1.04,.82,1.13])colors.push(col.r*v,col.g*v,col.b*v);
   if(last>=0)for(let k=0;k<2;k++)faces.push(last+k,n+k,n+k+1,n+k+1,last+k+1,last+k);
   last=n
  }
 }
 const shore=new T.BufferGeometry();
 shore.setAttribute('position',new T.Float32BufferAttribute(coords,3));
 shore.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 shore.setIndex(faces);
 const ridge=new T.Mesh(shore,new T.ShaderMaterial({
  vertexColors:true,side:T.DoubleSide,
  vertexShader:`varying vec3 tone;
   void main(){
    vec4 v=modelViewMatrix*vec4(position,1.);
    float d=length(v.xyz);
    vec3 mist=mix(vec3(.62,.75,.80),vec3(.987,.899,.709),smoothstep(440.,1010.,d));
    tone=mix(color,mist,1.-exp(-pow(d*.0019,2.)));
    gl_Position=projectionMatrix*v;
   }`,
  fragmentShader:`varying vec3 tone;void main(){gl_FragColor=vec4(tone,1.);
   #include <colorspace_fragment>
  }`
 }));
 district.add(ridge);
 plantSchool(district,trees,clock);
 return district
}
