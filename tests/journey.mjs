import assert from 'node:assert/strict';
import {adjudicate,reward,rankAt,readProfile} from '../shared/journey.mjs';
const rows=[{pid:'a',team:0,kills:0},{pid:'b',team:1,kills:0},{pid:'c',team:0,kills:0}];
for(const mode of ['ffa','team']){
 assert.equal(adjudicate(mode,rows,'a').tied,true);
 assert.equal(adjudicate(mode,rows,'a').won,false)
}
rows[0].kills=1;rows[1].kills=1;rows[2].kills=1;
assert.equal(adjudicate('ffa',rows,'a').tied,true);
assert.equal(adjudicate('team',rows,'b').margin,-1);
assert.equal(adjudicate('team',rows,'c').won,true);
rows[1].kills=3;
assert.equal(adjudicate('ffa',rows,'b').won,true);
assert.equal(adjudicate('team',rows,'b').won,true);
assert.equal(adjudicate('ffa',rows,'c').tied,false);
assert.equal(adjudicate('ffa',rows,'d').won,false);
let p=readProfile({title:'bad',xp:-999,recent:42});
assert.equal(p.title,'');assert.equal(rankAt(p.xp).level,1);
for(let i=0;i<44;i++){
 const s={seconds:60,won:i%2===0,damage:450,chain:3,blades:1,map:i%3,kills:4,deaths:1,suit:4+i%6,deficit:2,bots:true};
 const key='round-'+i,d=20160+(i>>1);
 const data=reward(p,key,s,d);
 p=data.profile;
 assert.ok(data.gain>=50);
 assert.equal(reward(p,key,s,d).gain,0);
 assert.deepEqual(reward(p,key,s,d).profile,p)
}
assert.equal(p.places,7);assert.equal(p.cast,496);assert.equal(p.wins,22);
assert.equal(p.rounds,44);assert.equal(p.days,22);assert.equal(p.returns,22);
p.title='闪光时刻';
p=reward(p,'after-gap',{seconds:60,damage:360,kills:5,deaths:0,blades:0,suit:3,map:2,chain:3,won:true},20190).profile;
assert.equal(p.days,1);assert.equal(p.bestDays,22);assert.equal(readProfile(p,20191).title,'闪光时刻');
console.log('Results, ties, local progression, daily rollover, duplicate protection and continuity verified.');
