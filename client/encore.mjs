// A single timeline drives the feet, hands, face, and stage lights. The cue
// starts 25 ms before the nominal grid. It never depends on rendered frames.
export const SHOW_LENGTH=10;
const {abs,min,max,cos,sin,PI,exp}=Math;
const limit=(x,a=0,b=1)=>max(a,min(b,x));
function ramp(b,start,end){
 const x=limit((b-start)/(end-start));return x*x*(3-2*x)
}
function peak(x,at,width){return exp(-(((x-at)/width)**2))}
function envelope(x,a,b,c,d){return ramp(x,a,b)-ramp(x,c,d)}
function arc(b,a,z){
 const t=limit((b-a)/(z-a));return 4*t*(1-t)
}
// External clips never create an award. A team can win even if the highest
// individual score belongs to the other team.
export function spotlight(result,rows){
 if(!result.me||result.tied||(!result.teams&&result.leaders.length!==1))return null;
 const eligible=result.teams?rows.filter(r=>r.team===(result.won?result.me.team:1-result.me.team)):result.leaders;
 if(!eligible.length)return null;
 const ordered=[...eligible].sort((a,b)=>b.kills-a.kills||b.damage-a.damage||a.deaths-b.deaths||a.joined-b.joined);
 return {star:result.won?result.me:ordered[0],featured:ordered[0],mvp:result.won&&ordered[0].pid===result.me.pid&&ordered[0].kills>0}
}
export function leadPose(seconds,reduced=false){
 const b=limit((seconds+.025)*2,0,20);
 const end=ramp(b,15.61,16.91),walk=1-end;
 const j=sin(PI*b),k=cos(PI*b),rock=cos(2*PI*b);
 const p=sin(PI*(b-.32)),pump=.5+.5*cos(2*PI*(b-.035));
 const accent=peak(b,16.99,.24)+.65*peak(b,18.97,.21);
 const clap=peak(b,6.02,.34)+peak(b,7.003,.34);
 const jump=arc(b,12.28,13.96),rise=arc(b,7.55,8.45);
 const dip=peak(b,12.08,.22)+peak(b,14.085,.172)+.63*peak(b,7.4,.14)+.72*peak(b,8.52,.17);
 const spin=ramp(b,12.18,14.07);
 const shift=envelope(b,.12,.98,2.1,3.05)-envelope(b,3.05,3.96,4.78,5.71);
 const travel=.172*shift+.061*k*walk*(1-jump);
 const pose={
  b,walk,clap,accent,jump,rise,dip,pump,spin,end,
  floorLift:jump*.36+rise*.173,
  sway:travel,
  bob:-.041-.069*pump*walk-.086*dip+.013*accent,
  turn:2*PI*spin+.104*k*walk,
  hipTilt:-.061*k*walk,
  twist:.289*sin((b-.71)*PI)*walk+.38*jump,
  bend:.083*p*walk+.109*dip-.076*jump-.036*end,
  lean:-.12*k*walk+.074*end,
  headTilt:.182*cos(PI*(b-.18))*walk+.142*end-.106*accent,
  nod:.102*cos(2*PI*(b-.135))*walk-.081*end,
  gaze:.183*cos(PI*(b-.102))*walk,
  heart:ramp(b,16.44,16.99)*(1+.119*accent+.034*sin(PI*b*2)),
  reach:ramp(b,16.47,17.3)-.61*ramp(b,17.86,18.66)+.28*accent,
  tail:sin(PI*(b-.324)),closed:b>16.55||b<.49||(b>3.35&&b<4.78)||(b>6&&b<7.89)||(b>12.17&&b<14.19)
 };
 if(reduced)Object.assign(pose,{end:1,walk:0,jump:0,rise:0,dip:0,pump:.31,clap:0,accent:0,floorLift:0,sway:0,bob:-.043,turn:0,hipTilt:0,twist:0,bend:-.032,lean:.025,headTilt:.081,nod:-.04,gaze:0,heart:1,reach:.368,tail:0,closed:true});
 return pose
}
export function pawTarget(q,s){
 const {b,walk,end,clap,jump,rise,reach}=q;
 const up=(1+s)/2;
 // The first two phrases point in opposite directions. Both paws meet
 // twice before a high V, a shuffle, and the final heart.
 const disco=up?envelope(b,.21,.84,2.22,2.88):envelope(b,2.17,2.91,4.28,4.98);
 const point=disco*(.74+.26*cos(2*PI*b));
 const swing=cos(PI*(b-.03))*s,groove=envelope(b,4,4.95,7,7.89);
 const sweep=envelope(b,8.46,9.0,11.98,12.37);
 const spread=envelope(b,13.97,14.93,15.6,16.72);
 const high=rise+spread*.57;
 let x=.386+.114*point+.043*swing+.15*high+.118*spread-.113*sweep*swing-.092*jump;
 let y=1.025+.096*swing+.611*point+.10*groove+.504*high+.376*sweep*(.4+.62*swing)+.32*jump*s;
 let z=.284+.057*sin(2*PI*b)-.17*point-.175*high+.135*sweep*(.5+.5*swing);
 x+=(.102-x)*clap;y+=(1.178-y)*clap;z+=(.497-z)*clap;
 return {x:s*(x*walk+.141*end),y:y*walk+(1.049+.056*reach)*end,z:z*walk+(.449+.104*reach)*end,point:point*walk,roll:.51*end+.18*clap+.5*jump}
}
export function footTarget(q,s){
 const {b,sway,walk,jump,rise}=q;
 const skip=max(0,s*sin(PI*b));
 const high=envelope(b,8.66,9.23,11.8,12.24);
 const step=walk*(.103*skip**1.2+.091*skip*high);
 const swing=.237*walk*sin(PI*b)**2*skip*high;
 const tuck=jump*(s<0?.213:.073)+.105*rise;
 // Each foot changes lanes in its own swing phase and stays planted on
 // the following downbeat. Offsets are evaluated relative to the hip.
 const phase=s>0?0:1;
 const move=ramp(b,.08+phase,.94+phase)-ramp(b,2.07+phase,2.94+phase)-ramp(b,3.08+1-phase,3.94+1-phase)+ramp(b,5.07+1-phase,5.91+1-phase);
 const ground=.132*move*walk;
 return {x:s*(.074+.036*skip*walk+.056*jump+.067*rise)+ground-sway,
  up:step+tuck,forward:swing+.068*skip*walk-.185*jump+(s<0?.096:.013)*rise,
  toe:.123*skip*walk+.285*jump-.238*swing}
}
