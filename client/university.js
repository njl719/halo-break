// Full-campus map. Geometry streams when the map is selected. The shared
// collision field and radar stay available independently of the renderer.
let universityTask;
function universityModel(){
 if(!universityTask)universityTask=(async()=>{
  const res=await fetch('/university.bin?v=10.1',{signal:AbortSignal.timeout(35000)});
  if(!res.ok)throw Error('Campus stream '+res.status);
  const u=unpackMember(new Uint8Array(await res.arrayBuffer()),gunzipSync);
  const data=new DataView(u.buffer,u.byteOffset,u.length);
  let off=4+data.getUint32(0,true);
  const [meshList,palette,plates,extra]=JSON.parse(new TextDecoder().decode(u.subarray(4,off)));
  // The original viewer supplies a separate lighting shader for window
  // glass. Tint the slots in linear space for our daylight renderer.
  Object.assign(palette,{
   1:[.51,.56,.51],5:[.4,.46,.48],6:[.655,.608,.49],30:[.152,.285,.37],31:[.30,.465,.53],
   32:[.06,.174,.25],33:[.425,.48,.415],34:[.124,.224,.293],35:[1,.76,.335]
  });
  const base=campusSurface();
  const surfaceTypes=new Uint8Array(palette.length);
  for(const i of [26,30,31,32,33,34,54])surfaceTypes[i]=2;
  surfaceTypes[16]=1;
  for(const [hex,id] of Object.entries(extra.materials)){
   const r=parseInt(hex.slice(0,2),16),g=parseInt(hex.slice(2,4),16),b=parseInt(hex.slice(4),16);
   if(r>107&&r>g*1.276&&b<115)surfaceTypes[id]=1;
   if(b>r*1.175&&g>r+5&&r<142)surfaceTypes[id]=2;
   if(Math.min(r,g,b)>162&&Math.abs(r-g)<23)surfaceTypes[id]=3
  }
  const water={uniforms:{time:{value:0}}};
  const root=new T.Group(),birds=[],trees=[],tram=[];

  let triangles=0;
  for(const [kind,n,count,ox,oy,oz,sx,sy,sz] of meshList){
   const positions=new Float32Array(n*3),colors=new Uint8Array(n*3),types=new Uint8Array(n),indices=new Uint16Array(count);
   for(let i=0;i<n;i++){
    const v=i*3,j=off+i*2;
    positions[v]=ox+data.getUint16(j,true)*sx;
    positions[v+1]=oy+data.getUint16(j+n*2,true)*sy;
    positions[v+2]=oz+data.getUint16(j+n*4,true)*sz;
    const paint=u[off+6*n+i],rgb=palette[paint],height=positions[v+1];
    types[i]=surfaceTypes[paint];
    const contact=(paint>=16&&paint<=34||paint>=37&&paint<=40||paint>=47&&paint<=64)
      ?.7+.3*clamp((height-1)*.39):1;
    const reflection=paint>=30&&paint<=34?.72+.47*clamp(height*.068):1;
    for(let k=0;k<3;k++)colors[v+k]=Math.min(255,Math.round(rgb[k]*255*contact*reflection))
   }
   off+=n*7;
   for(let i=0,j=0;i<count;i++){
    j=(j+data.getUint16(off+i*2,true))&65535;indices[i]=j
   }
   off+=2*count;

   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.BufferAttribute(positions,3));
   geo.setAttribute('color',new T.BufferAttribute(colors,3,true));
   geo.setAttribute('surfaceType',new T.BufferAttribute(types,1));
   geo.setIndex(new T.BufferAttribute(indices,1));geo.computeVertexNormals();geo.computeBoundingSphere();
   const m=new T.Mesh(geo,base);m.name=kind;
   m.receiveShadow=kind!=='water';m.castShadow=kind==='site'||kind==='grove';
   if(kind.startsWith('swan'))birds.push(m);
   if(kind==='tram')tram.push(m);
   if(kind==='grove')trees.push(m);
   root.add(m);triangles+=count/3
  }
  if(off+720*1600!==u.length||triangles!==extra.triangles)throw Error('Incomplete school model');
  const horizon=schoolGardens(root,extra,u.slice(off),water);
  if(plates)universitySigns(root,plates);
  root.position.z=MID;
  return {root,water,birds,trees,tram,triangles,horizon}
 })().catch(e=>{universityTask=null;throw e});
 return universityTask
}
function buildUniversity(room,dome){
 const visible=group(room);
 let model=null,nextTry=Infinity;
 schoolField();
 const training=group(visible);
 buildTerraces(SCHOOL,training);
 const interiorTick=buildInteriors(visible);
 function begin(){
  nextTry=Infinity;
  universityModel().then(value=>{
   model=value;room.add(value.root);
   room.userData.landmarks=value.triangles;
   gpu.shadowMap.needsUpdate=true
  }).catch(()=>{nextTry=performance.now()+3600})
 }
 begin();
 function tick(t){
  training.visible=!atlas.open&&!race?.free;
  interiorTick();
  if(!model){if(performance.now()>nextTry)begin();return}
  model.horizon.visible=!survey.active;
  model.water.uniforms.time.value=t;
  for(const [i,b] of model.birds.entries()){
   b.position.set(.66*Math.sin(.34*t+i),.016*Math.cos(t*1.9+i),1.08*Math.sin(t*.22+i))
  }
 }
 return {room,dome,tick}
}

// All facade lettering shares one draw call. Each panel is placed in the
// same local coordinate system as the source mesh, without a floating tag.
function universitySigns(root,plates){
 const surface=document.createElement('canvas'),w=512,h=160,cols=4,rows=Math.ceil(plates.length/4);
 const scale=compactGraphics?.5:1;
 surface.width=cols*w*scale;surface.height=rows*h*scale;
 const c=surface.getContext('2d'),vertices=[],uv=[],ix=[];c.scale(scale,scale);
 const entries=plates;
 for(let i=0;i<entries.length;i++){
  const [title,role,x,y,z,dx,dz,high]=entries[i];
  const col=i%cols,row=Math.floor(i/cols),d=Math.hypot(dx,dz);
  const offset=role==='Entrance'?.064:.046;
  const cx=x-dz*offset/d,cz=z+dx*offset/d;
  c.save();c.translate(w*col,h*row);
  const panel=['Library','Gate','Stone','Board','West','Frieze'].includes(role);
  c.fillStyle=panel?'#9b261e':'#102f46';c.fillRect(0,0,w,h);
  c.fillStyle=panel?'#ffdb79':'#61dccc';
  c.fillRect(0,4,w,5);c.fillRect(0,h-9,w,5);
  c.textAlign='center';c.textBaseline='middle';
  c.fillStyle=panel?'#fff1c5':'#ffffff';
  c.font='900 108px "Microsoft YaHei",sans-serif';
  if(role==='Board'){
   c.fillStyle='#182f39';c.fillRect(0,0,w,h);
   c.fillStyle='#194752';
   for(let x=0;x<w;x+=9)c.fillRect(x,0,2,h);
   c.strokeStyle='#4a6265';c.lineWidth=1;
   for(let y=4;y<h;y+=6){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke()}
   c.font='900 60px "Microsoft YaHei", sans-serif';
   c.fillStyle='#ffdfab';c.fillText(title,w/2,66,390);
   c.font='600 17px Arial';c.fillStyle='#b5fff1';
   c.fillText('H E M I N G     /     L A K E S I D E',w/2,116,376)
  }else if(role==='Frieze'||role==='West'){
   c.fillStyle=role==='West'?'#cfcfc8':'#efebdf';c.fillRect(0,0,w,h);
   c.font='900 127px "Microsoft YaHei",sans-serif';c.fillStyle='#7c2822';
   for(let j=0;j<title.length;j++)c.fillText(title[j],w/2+(j-(title.length-1)/2)*87,83,66)
  }else if(role==='Library'){
   c.fillStyle='#9c492f';c.fillRect(0,0,w,h);c.fillStyle='#ffcf78';
   for(let j=0;j<3;j++){
    c.save();c.translate((j+.5)*w/3,h/2);c.rotate(-pi*.5);c.fillText(title[j],0,4);c.restore()
   }
  }else if(role==='Gate'){
   c.font='900 143px "Microsoft YaHei",sans-serif';
   for(let j=0;j<title.length;j++)c.fillText(title[j],w/2+(j-(title.length-1)/2)*78,85,43)
  }else c.fillText(title,w/2,85,w-42)
  c.restore();
  const k=i*4;
  for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
   vertices.push(cx+(a-.5)*dx,y+(b-.5)*high,cz+(a-.5)*dz);
   const s=role==='Library'?1-b:a,t=role==='Library'?1-a:1-b;
   uv.push((w*col+2+(w-4)*s)/(cols*w),1-(h*row+2+(h-4)*t)/(rows*h))
  }
  ix.push(k,k+1,k+2,k,k+2,k+3)
 }
 const tex=new T.CanvasTexture(surface);tex.colorSpace=T.SRGBColorSpace;
 tex.anisotropy=Math.min(4,gpu.capabilities.getMaxAnisotropy());
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);
 const signs=new T.Mesh(g,new T.MeshBasicMaterial({map:tex,toneMapped:false}));
 signs.name='Campus lettering';root.add(signs)
}

// Recesses and mortar keep their real game-space frequency at ground level.
// Derivative filtering fades tiny details cleanly before they can shimmer.
function campusSurface(){
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.79,flatShading:true,metalness:.026,side:T.DoubleSide});
 mat.onBeforeCompile=s=>{
  s.vertexShader=`attribute float surfaceType;
   varying vec3 worldPoint; varying float finishCode;
  `+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    worldPoint=(modelMatrix*vec4(position,1.)).xyz;
    finishCode=surfaceType;`);
  s.fragmentShader=`varying vec3 worldPoint; varying float finishCode;
   float mortar(vec2 p,vec2 grad,float seam){
    vec2 line=abs(fract(p-.5)-.5);
    vec2 mask=(1.-smoothstep(vec2(.25),vec2(.84),grad))*(1.-smoothstep(vec2(.0),grad+seam,line));
    return max(mask.x,mask.y);
   }
`+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec3 g=normalize(cross(dFdx(worldPoint),dFdy(worldPoint)));
    vec2 t=abs(g.y)>.69?worldPoint.xz:vec2(abs(g.x)>.64?worldPoint.z:worldPoint.x,worldPoint.y);
    vec2 grad=max(fwidth(t),vec2(.0001));
    if(finishCode>.5&&finishCode<1.5){
      vec2 b=t*vec2(2.19,5.16);b.x+=mod(floor(b.y),2.)*.5;
      float m=mortar(b,grad*vec2(2.19,5.16),.032);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.28+.032,.82*m);
    }
    if(finishCode>1.5&&finishCode<2.5){
      vec3 ref=reflect(normalize(worldPoint-cameraPosition),g);
      float high=smoothstep(-.28,.37,ref.y);
      float sky=smoothstep(.11,.23,ref.y+.091*sin(ref.x*42.+ref.z*5.));
      float rim=abs(dot(g,normalize(worldPoint-cameraPosition)));
      vec3 glass=(.68+.47*high)*diffuseColor.rgb+vec3(.033,.042,.063)*(sky+1.-rim);
      float fade=mortar(t*vec2(.637,.93),grad*vec2(.637,.93),.009);
      diffuseColor.rgb=mix(glass,vec3(.45,.48,.46),.45*fade);
    }
    if(finishCode>2.5){
      float joint=mortar(t*.72,grad*.72,.013);
      diffuseColor.rgb*=1.-.143*joint;
    }
    float shadow=.76+.24*smoothstep(1.,2.45,worldPoint.y);
    diffuseColor.rgb*=shadow;
   `)
 };
 return mat
}
