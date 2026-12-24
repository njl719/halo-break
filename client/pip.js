const honey=0xffc830;
const downMat=new T.MeshStandardMaterial({vertexColors:true,color:0xe3d6c5,roughness:.67,metalness:.016});
function softBall(g,c,x,y,z,sx,sy,sz,mat=null){
 const m=mesh(g,new T.SphereGeometry(1,20,13),c,x,y,z);
 if(mat)m.material=mat;m.scale.set(sx,sy,sz);return m
}
function finishSoft(g,matte=false){
 bake(g);for(const part of g.children)if(part.material===mat)part.material=matte?downMat:ceramic;
 return g
}


// Repaint the support sleeve and knuckles without touching the weapon finish.
// The four firearms share a single support-hand mesh.
const roleCloth=[
 [0x253d55,0x14263d,0x38526f,0xf2983a],
 [0xe0f1f2,0x1a3244,0x337381,0x2fffdc],
 [0x364965,0x111728,0x344760,0xf9be38],
 [0x635797,0x201937,0x503d77,0xd99aff],
 [0xfdbd28,0x69351b,0x8f4b23,0xe59231],
 [0xae271e,0x311d2c,0x823332,0xffc447],
 [0x18575f,0x211927,0x453444,0xd88c47],
 [0x766185,0x353048,0x675772,0x41ffdc],
 [0xeee9df,0x20273b,0x405272,0x14cec3],
 [0x222039,0x161728,0xaf2826,0xfbbc47]
];
const sourceColors=new WeakMap();
function dressGloves(index){
 const colors=roleCloth[index].map(c=>new T.Color(c));
 const wear=[guns[0].grip,bladeFist,katanaGrip];
 for(const arm of wear){
  if(!arm)continue;
  arm.traverse(node=>{
   if(!node.isMesh||node.material===lit)return;
   const g=node.geometry,a=g.attributes.color,p=g.attributes.position;
   if(!a)return;
   if(!sourceColors.has(g))sourceColors.set(g,a.array.slice());
   const base=sourceColors.get(g),tint=new T.Color();
   const rifle=arm===guns[0].grip,cover=node.parent.name==='wrist';
   for(let i=0;i<a.count;i++){
    const z=p.getZ(i),y=p.getY(i);
    const value=tint.fromArray(base,i*3).getHex();
    if(rifle){
     if(value===blued)tint.copy(y<-.2?colors[0]:colors[2]);
     if(value===black)tint.copy(colors[1]);
     if(value===trim||value===patina)tint.copy(colors[3]);
     if(index===4){
      const distance=clamp((-.17-y)*6);
      tint.copy(z<-.09?colors[1]:colors[2]).lerp(colors[0],distance)
     }
    }else if(cover){
     if(value===0xbfd4df)tint.copy(colors[0]);
     if(value===0x182338)tint.copy(colors[1]);
     if(value===0x273d56||value===ink)tint.copy(colors[2]);
     if(value===orange)tint.copy(colors[3])
    }else{
     if(value===0x182338)tint.copy(colors[1]);
     if(value===0x283956)tint.copy(colors[2]);
     if(value===0x344964)tint.copy(colors[3])
    }
    tint.toArray(a.array,i*3)
   }
   a.needsUpdate=true
  })
 }
}
