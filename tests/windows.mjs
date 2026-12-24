import assert from 'node:assert/strict';
import {buildings as homes,inWorld,inHouse,planOf} from '../shared/interiors.mjs';
import {lakeBody,advanceBody,lakeClear,supportAt} from '../shared/skyway.mjs';
let falls=0,hops=0,same=0,ground=0;let total=0,blocked=0,none=0,kinds={},fails=[];
for(const h of homes)for(const f of planOf(h).floors){
 if(!f.n||f.top)continue;
 let passed=0;
 for(const a of f.apertures){
  if(a.door)continue;
  total++;
  const dir=a.axis?[a.sign,0]:[0,a.sign];
  const t=a.fixed-a.sign*.64;
  const [x,z]=inWorld(h,...(a.axis?[t,a.at]:[a.at,t]));
  const body=lakeBody(x,z,f.y,4);
  if(!lakeClear([x,f.y+1.72,z,0],.31,4)||!body.ground){
    blocked++;continue
  }
  const vx=(dir[0]*h.c+dir[1]*h.s)*.084,vz=(dir[1]*h.c-dir[0]*h.s)*.084;
  for(let k=0;k<22;k++)advanceBody(body,vx,vz,1/60,0,k===0);
  const end=inHouse(h,body.x,body.z)[a.axis?0:1];
  if((end-a.fixed)*a.sign>.41){
   passed++;
   for(let j=0;j<167;j++)advanceBody(body,j<18?vx*.94:0,j<18?vz*.94:0,1/60,0,false);
   if(!body.ground||!lakeClear([body.x,body.y+1.72,body.z,0],.28,4))fails.push([h.title,f.n,a.at,body.y]);
   if(body.y<f.y-.01)falls++;else if(body.y>f.y+1.2)hops++;else same++;
   if(body.y<1.1)ground++
  }else{fails.push([h.id,f.n,a.at,a.fixed,end])}
 }
 if(!passed){if(f.n===1)console.log('none',h.id,h.title,f.apertures.map(a=>[a.axis,a.sign,a.at.toFixed(1)]));none++}
}
console.log({total,blocked,none,fail:fails.length,falls,hops,same,floor:ground},fails.slice(0,3))
assert.equal(none,0);
assert.equal(blocked,0);
assert.equal(fails.length,0);
assert.equal(total,685);
