import assert from 'node:assert/strict';
import {OPTICS,lensIndex,fovAt,aimScale,focusPower,stickGain,pressTime,carryPress,wheelStep} from '../client/handling.mjs';
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-8,x+' versus '+y);
for(const {power} of OPTICS){
 const fov=fovAt(power);
 near(aimScale(fov),1/power);
 for(const goal of [2,4.7,8]){
  const samples=[30,60,120,165].map(rate=>{
   let value=power;
   for(let i=1;i<=rate;i++){
    const next=focusPower(value,goal,1/rate);
    assert.ok(Math.abs(next-goal)<=Math.abs(value-goal));
    value=next;
    if(i*5===rate)near(value,focusPower(power,goal,.2))
   }
   return value
  });
  for(const final of samples)near(final,goal)
 }
}
for(const v of ['NaN','-1','01',' ',null,{},'Infinity',3,4,.1,''])assert.equal(lensIndex(v),1);
for(const v of [0,1,2])assert.equal(lensIndex(String(v)),v);
const acc={total:0,next:0,zone:null,last:0};
for(let i=0;i<7;i++)assert.equal(wheelStep(acc,{deltaY:-6},i*2,true),0);
assert.equal(wheelStep(acc,{deltaY:-6},16,true),-1);
assert.equal(wheelStep(acc,{deltaY:-150},20,true),0);
assert.equal(wheelStep(acc,{deltaY:2,deltaMode:1},300,true),1);
assert.equal(wheelStep(acc,{deltaY:-1,deltaMode:2},500,false),-1);
near(stickGain(0),0);near(stickGain(.066),0);
assert.ok(stickGain(.0661)*.0661<.001);
for(let i=0;i<=1000;i++)assert.ok(stickGain(i/1000)*i/1000<=1.000001);
for(const hz of [23,30,60,90,120,165,240])for(const field of [0,1,2]){
 for(const ms of [1,16,58,80,125,143,149,150,151,205,354,600]){
  const lock=[0,0,0];lock[field]=ms*.001;
  let q=pressTime(...lock),ticks=0,shots=0;
  while(ticks<hz*2){
   const ready=++ticks/hz+1e-12>=ms/1000;
   q=carryPress(q,1/hz,ready);
   if(q>0&&ready){shots++;q=0}
  }
  assert.equal(shots,ms<=150?1:0,hz+' Hz, delay '+ms+' ms')
 }
}
console.log('FOV, zoom slew, wheel, joystick and 252 input boundary cases verified.');
