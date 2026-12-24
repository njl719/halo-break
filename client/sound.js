let ac,noise,muted=setting('mute','0')==='1';
function initSound(){
try{if(!ac){ac=new AudioContext({latencyHint:'interactive'});noise=ac.createBuffer(1,ac.sampleRate*.66,ac.sampleRate);let arr=noise.getChannelData(0);for(let i=0;i<arr.length;i++)arr[i]=Math.random()*2-1}
ac.resume().catch(()=>{});loadSamples()}catch{}
}
function tone(f,to,d,vol=.08,type='sine',delay=0){
if(muted||!ac)return;let t=ac.currentTime+delay,g=ac.createGain(),o;
if(type==='noise'){o=ac.createBufferSource();o.buffer=noise;let filter=ac.createBiquadFilter();filter.frequency.value=f;o.connect(filter);filter.connect(g)}
else{o=ac.createOscillator();o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(to,t+d);o.connect(g)}
g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);g.connect(bus());o.start(t);o.stop(t+d)
}
$('sound').onclick=()=>{muted=!muted;$('sound').classList.toggle('muted',muted);initSound();tone(630,920,.1)};
function bus(){
 if(!mix){mix=ac.createDynamicsCompressor();mix.threshold.value=-14;mix.knee.value=12;mix.ratio.value=5;mix.attack.value=.002;mix.release.value=.14;master=ac.createGain();master.gain.value=Number(setting('volume','80'))/100;mix.connect(master).connect(ac.destination)}
 return mix
}
function layer(hz,stop,dur,gain,delay,pan=0,q=.68){
 if(!ac||muted)return;
 let n=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain(),pos=ac.createStereoPanner(),s=ac.currentTime+delay;
 n.buffer=noise;n.playbackRate.value=.92+rand()*.13;
 f.type='bandpass';f.Q.value=q;f.frequency.setValueAtTime(hz,s);f.frequency.exponentialRampToValueAtTime(stop,s+dur);
 pos.pan.value=clamp(pan,-1,1);g.gain.setValueAtTime(gain,s);g.gain.exponentialRampToValueAtTime(.0001,s+dur);
 n.connect(f).connect(g).connect(pos).connect(bus());n.start(s,rand()*.05);n.stop(s+dur)
}
function report(){
 let k=[1,1.47,.7,.58][slot]*(.95+rand()*.11);
 sampleShot(slot,null);layer(6100*k,1550,.066,.29,0);layer(1170*k,280,.18,.38,0);layer(324,116,.32,.52,.004);
 tone(166*k,43,.193,.36,'sine');tone(112*k,41,.106,.17,'triangle');
 layer(3800,610,.069,.165,.033,.38);layer(1900,430,.32,.115,.079,-.67);layer(1100,340,.44,.106,.127,.64);
 tone(3021*k,2870,.059,.026,'sine',.069);
 if(wep.left<4)tone(1510,790,.063,.054,'triangle',.025)
}
function impact(dead,crit,x){
 layer(1380,330,.24,dead?.41:.18,.032,2*x-1);
 if(dead){tone(123,42,.25,.17,'triangle',.051);layer(351,78,.4,.39,.046,2*x-1)}
 let n=crit?1350:650;tone(n,n*1.41,.098,.055,'sine',.047);
 if(crit)tone(2093,2349,.17,.049,'sine',.08);
 if(dead&&combo%5===0)[554,740,1109].forEach((k,i)=>tone(k,k,.19,.08,'triangle',.09+i*.056))
}


let master, musicNode, musicGain, samplesStarted=false, stepSerial=0;
let musicOn=setting('music','1')==='1';
const library={};
// A shared rehearsal can fetch the small cue early. Decoding and playback
// stay behind the normal user gesture. Never cache a failed request.
let cueBytes=null,decodingCue=false;
function fetchDanceCue(){
 if(!cueBytes){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),5500);
  cueBytes=fetch('/sfx/pocket-disco.mp3',{signal:controller.signal}).then(r=>{
   if(!r.ok)throw new Error('Cue unavailable');
   return r.arrayBuffer()
  }).catch(()=>{cueBytes=null;return null}).finally(()=>clearTimeout(timer))
 }
 return cueBytes
}
if(musicOn&&!muted&&new URLSearchParams(location.hash.slice(1)).has('victory'))fetchDanceCue();
async function prepareDanceCue(){
 if(decodingCue||library['pocket-disco']||!ac)return;
 decodingCue=true;
 try{
  for(let i=0;i<2;i++){
   const data=await fetchDanceCue();
   if(data){
    try{library['pocket-disco']=await ac.decodeAudioData(data)}
    catch{}finally{cueBytes=null}
    if(library['pocket-disco']){syncDanceTrack();return}
   }
   if(i===0)await new Promise(resolve=>setTimeout(resolve,230));
   if(!honours.running&&!honours.busy)break
  }
 }finally{decodingCue=false}
}
function loadSamples(){
 if(samplesStarted)return;
 samplesStarted=true;
 if(musicOn&&!muted)prepareDanceCue();
 for(const key of ['chuckle','compact','lock','foot1','foot2','foot3','rail','scatter','pump','blade','swish','victory','lobby']){
  fetch('/sfx/'+key+'.mp3').then(res=>res.arrayBuffer()).then(b=>ac.decodeAudioData(b)).then(buffer=>{
   library[key]=buffer;
   if(key==='lobby')updateMusic();
  }).catch(()=>{})
 }
}
function updateMusic(){
 if(!ac||!library.lobby)return;
 if(!musicNode){
  musicNode=ac.createBufferSource();musicNode.buffer=library.lobby;musicNode.loop=true;
  musicGain=ac.createGain();musicGain.gain.value=0;
  musicNode.connect(musicGain).connect(bus());musicNode.start();
 }
 let target=state==='menu'&&!muted&&musicOn&&!document.hidden&&!honours.running&&!honours.preview?(cinema.playing?(cinema.paused?0:.106):honours.open?0:.153):0;
 musicGain.gain.setTargetAtTime(target,ac.currentTime,target?.45:.09)
}
function sample(name,level=.5,rate=1,delay=0,place){
 if(!ac||muted||!library[name]||document.hidden)return;
 const source=ac.createBufferSource(),gain=ac.createGain();
 source.buffer=library[name];source.playbackRate.value=rate;
 let channel=source;
 if(place?.rig){gain.gain.value=level;source.connect(gain).connect(fieldFor(place));source.start(ac.currentTime+delay);return}
 if(place){
  let to=place.clone().sub(pos),range=to.length();
  if(range>42)return;
  let pan=ac.createStereoPanner(),low=ac.createBiquadFilter(),blocked=!clearPath(pos,place);
  pan.pan.value=clamp(to.normalize().dot(V(1,0,0).applyQuaternion(cam.quaternion)),-1,1);
  low.type='lowpass';low.frequency.value=blocked?1300:Math.max(4200,18000-range*460);
  level*=Math.min(1,5.4/(range+.8))*(blocked?.56:1);
  channel=source.connect(low).connect(pan)
 }
 gain.gain.value=level;
 channel.connect(gain).connect(bus());source.start(ac.currentTime+delay)
}
function sampleShot(kind,place){
 if(kind>=4){sample('swish',.79,kind===5?.74:1,0,place);return}
 const speed=[.79,1.12,.99,1.02][kind]*(.968+.064*rand());
 sample(['compact','compact','scatter','rail'][kind],place?.73:[.65,.46,.83,.81][kind],speed,0,place);
 if(kind===0)sample('scatter',.22,1.47*speed,.008,place);
 if(kind===3)sample('scatter',.31,.77,.02,place)
}
function stepSound(point,speed,low){
 sample('foot'+(1+stepSerial++%3),(point?.rig?(friends(net.me,point.m)?.096:.48):.154)*Math.min(1.25,speed)*(1-.66*low),.91+rand()*.17,0,point)
}
function confirmTone(){
 tone(1060,1220,.041,.042,'sine');tone(1290,1180,.074,.028,'sine',.042)
}
function unlockAudio(){
 initSound();updateMusic()
}
document.addEventListener('pointerdown',unlockAudio,{once:true,capture:true});
document.addEventListener('keydown',unlockAudio,{once:true,capture:true});
document.addEventListener('visibilitychange',updateMusic);


// Reuse one directional field per remote pilot. All their cues (including
// tails already sounding) follow local head movement. No microphone is used.
let useHeadphones=setting('headphones','1')==='1';
function fieldFor(e){
 if(!ac||!e)return;
 if(!e.field){
  const low=ac.createBiquadFilter(),gain=ac.createGain(),pan=ac.createPanner();
  low.type='lowpass';low.Q.value=.22;
  pan.distanceModel='linear';pan.refDistance=1;pan.rolloffFactor=0;
  pan.panningModel=useHeadphones?'HRTF':'equalpower';
  low.connect(gain).connect(pan).connect(bus());
  e.field={low,gain,pan,last:0};
  updateField(e)
 }
 return e.field.low
}
function updateField(e){
 if(!ac||!e.field||ac.state!=='running')return;
 let {low,gain,pan}=e.field;
 let p=e.view,from=V(p[0],p[1]-.29,p[2]),distance=from.distanceTo(pos);
 const dir=from.sub(pos).applyQuaternion(cam.quaternion.clone().invert()).normalize();
 let t=ac.currentTime;
 if(t-e.field.last<.015&&e.field.last!==0)return;
 const mode=useHeadphones?'HRTF':'equalpower';
 if(pan.panningModel!==mode)pan.panningModel=mode;
 let smooth=e.field.last?.026:.001;
 if(pan.positionX){
  pan.positionX.setTargetAtTime(dir.x,t,smooth);pan.positionY.setTargetAtTime(dir.y,t,smooth);pan.positionZ.setTargetAtTime(dir.z,t,smooth)
 }else pan.setPosition(dir.x,dir.y,dir.z);
 let occluded=!e.seen;
 const attenuation=Math.min(1.08,6/(distance+.6))*(occluded?.58:1);
 const cutoff=occluded?1510:clamp(18400-distance*440,4800,18000);
 low.frequency.setTargetAtTime(cutoff,t,smooth);
 gain.gain.setTargetAtTime(attenuation,t,smooth);
 e.field.last=t
}
function disconnectField(e){
 if(!e.field)return;
 e.field.pan.disconnect();e.field.gain.disconnect();e.field.low.disconnect();e.field=null
}
