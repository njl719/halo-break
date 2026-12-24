// The live renderer and Blender export paint paths in their source order.
function paint(c,commands){
 c.lineJoin='round';c.lineCap='round';
 for(const p of commands){
  c.beginPath();c.moveTo(p[2],p[3]);
  for(let i=4;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
  if(p[1]){c.strokeStyle='#'+p[0];c.lineWidth=p[1];c.stroke()}
  else {c.fillStyle='#'+p[0];c.closePath();c.fill()}
 }
}
export function schoolPaving(commands,rate){
 const canvas=document.createElement('canvas');
 canvas.width=720*rate;canvas.height=1600*rate;
 const c=canvas.getContext('2d',{alpha:false});
 c.setTransform(rate,0,0,rate,360*rate,800*rate);
 paint(c,commands);
 return canvas
}

// Paving near the camera needs more texels per metre than an aerial view.
// A small moving window avoids a full-resolution texture for every street.
export function pavingWindow(commands,pixels){
 const canvas=document.createElement('canvas'),batches=new Map(),cell=32;
 const key=(i,j)=>i+j*256;
 canvas.width=canvas.height=pixels;
 const c=canvas.getContext('2d',{alpha:false});
 for(const p of commands){
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
  for(let i=2;i<p.length;i+=2){
   left=Math.min(left,p[i]);right=Math.max(right,p[i]);
   top=Math.min(top,p[i+1]);bottom=Math.max(bottom,p[i+1])
  }
  const margin=p[1]*.5+.2;
  for(let j=Math.floor((top-margin)/cell);j<=Math.floor((bottom+margin)/cell);j++){
   for(let i=Math.floor((left-margin)/cell);i<=Math.floor((right+margin)/cell);i++){
    const k=key(i,j);let list=batches.get(k);
    if(!list){list=[];batches.set(k,list)}
    list.push(p)
   }
  }
 }
 const rate=pixels/64,commandsInOrder=new Map(commands.map((p,k)=>[p,k]));
 let x=Infinity,z=Infinity;
 function update(px,pz,anchor){
  if(Math.max(Math.abs(px-x),Math.abs(pz-z))<=13)return false;
  x=Math.round(px/16)*16;z=Math.round(pz/16)*16;
  const local=new Set();
  for(let j=Math.floor(z/cell)-1;j<=Math.ceil(z/cell);j++){
   for(let i=Math.floor(x/cell)-1;i<=Math.ceil(x/cell);i++){
    const group=batches.get(key(i,j));
    if(group)for(const p of group)local.add(p)
   }
  }
  const sorted=Array.from(local).sort((a,b)=>commandsInOrder.get(a)-commandsInOrder.get(b));
  c.setTransform(rate,0,0,rate,(32-x)*rate,(32-z)*rate);
  c.fillStyle='#84ad61';c.fillRect(x-32,z-32,64,64);
  paint(c,sorted);
  anchor.set(x,z);return true
 }
 return {canvas,update}
}
