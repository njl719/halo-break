// The original central lanes keep their landmarks. The flanks have their
// own sight lines and return paths, with a different silhouette in each arena.
export const sizes=[[12,20],[13.6,22],[14.5,21],[16,25],[360,800]];
export const routeNames=['花廊','货桥','遗台','天桥','校园'];
export const arenaTips=[
 '走两侧花廊绕后，借矮箱跳进中庭。',
 '沿货坡上桥，或从桥下的集装箱间穿过。',
 '登上石台远望，沿阶石跳进侧巷。',
 '踩金色跳台飞上天桥，也可以从桥底穿过。',
 '按 M 看全校。5 分钟局轮转四个集结区。'
];
export function expand(id,core,mid){
 const [w,l]=sizes[id];
 const solids=core.filter(([x,z])=>Math.abs(x)<7&&z<3&&z> -28)
   .map(b=>[...b,.9,'core',0]);
 const add=(x,q,a,b,y,kind,floor=.9,k=0)=>solids.push([x,q+mid,a,b,y,floor,kind,k]);
 if(id===1)add(0,0,16.8,3.6,4.6,'bridge',4.14);
 for(const s of [1,-1]){
  add(s*(w+.16),0,.32,l*2+.64,2.15,'boundary');
  add(0,s*(l+.16),w*2,.32,2.15,'boundary');
  const place=(x,z,...rest)=>add(s*x,s*z,...rest);
  if(id===0){
   // The low garden side has a short ramp and two return steps. The view
   // from the terrace sweeps across the court but not the enemy spawn.
   place(9.45,0,3.86,8,3.16,'terrace');
   place(9.45,7,3.08,6,2.08,'slope',.90,-.36*s);
   place(9.45,-7.55,3.35,2.16,1.72,'vault');
   place(9.45,-5.16,3.35,2.14,2.44,'vault');
   place(10.46,-1.47,1.31,1.71,4.77,'upper',3.16);
   place(7.88,1.44,.68,2.68,3.9,'bench',3.16);
   place(8.03,13.12,2.22,1.54,2.87,'brick');
   place(10.67,-13.06,1.72,2.53,2.37,'stone');
   place(1.85,15.87,2.9,1.33,2.38,'stone');
   place(-5.09,16.85,1.83,1.47,3.1,'brick');
   place(6.04,4.29,1.04,1.55,1.66,'vault');
  }else if(id===1){
   // Protected catwalk with space to cut through under its central span.
   place(10.2,0,3.6,9,4.6,'terrace');
   place(10.2,9.5,3.6,10,2.8,'slope',.9,-s*.36);
   for(let i=0;i<4;i++)place(10.2,-(12.94-i*2.33),3.47,2.14,1.72+.72*i,'vault');
   place(11,-1.38,1.16,2.3,6.36,'upper',4.6);
   place(5.62,1.39,2.9,.68,5.54,'parapet',4.6);
   place(1.32,-1.29,1.56,.81,5.31,'bench',4.6);
   place(6.28,11.43,1.7,3.27,3.07,'brick');
   place(-7.18,8.11,1.78,1.48,2.43,'stone');
   place(3.64,15.56,3.42,1.65,3.02,'brick');
   place(-2.67,17.6,4.33,1.81,2.24,'stone');
   place(10.61,18.8,2.4,1.77,2.79,'brick');
  }else{
   // Staggered observation towers. The outside lane snakes past two
   // fountains and the mid-height stones allow a drop back into the market.
   place(10.28,2.2,4.5,6.56,3.88,'terrace');
   place(10.28,-5.08,3.6,8,2.44,'slope',.90,s*.36);
   for(let i=0;i<3;i++)place(10.28,11.39-2.35*i,3.56,2.18,1.72+.72*i,'vault');
   place(11.57,.55,1.52,2.16,5.49,'upper',3.88);
   place(8.46,3.42,.78,2,4.53,'bench',3.88);
   place(6.67,4.72,1.66,1.68,1.71,'vault');
   place(6.65,7.31,1.71,1.61,2.43,'vault');
   place(4.99,15.76,2.72,2.16,3.79,'brick');
   place(-2.58,16.76,3.95,1.24,2.37,'stone');
   place(11.66,16.64,2.44,2.25,3.24,'brick');
   place(-8.42,12.69,2.45,1.68,2.38,'stone');
   place(-13.46,4.97,1.68,2.51,2.13,'stone');
  }
 }
 return solids;
}


export const blocks = [];
for (const side of [-1,1]){
 for(let i=0;i<4;i++)blocks.push([side*(4.55-i%2*.83),-8-i*5.5,2.21,2.31,2.84]);
 blocks.push([side*7.32,-13,.38,32,2.13]);
}
blocks.push([-1,-11,2.5,1.35,3.36],[1.46,-18,2.75,1.6,3.2],[0,-25,2.55,1.28,2.27],[-3.75,-3.2,1.9,1.55,2.26],[4,-3.6,1.96,1.51,2.26],[0,3.12,14.6,.38,2.3],[0,-28.52,14.6,.38,2.3]);
// The original three arenas share a ground plane and a perimeter.
// Cover is [centerX, centerZ, width, depth, topY]. The two new lanes
// are symmetric under a half-turn around midfield.
const edge=blocks.filter(([x,z])=>Math.abs(x)>7||z>3||z< -28);
function reflect(half,...center){
 return [...half,...half.map(([x,z,w,d,h])=>[-x,-25.4-z,w,d,h]),...center,...edge]
}
export const originals=[
 blocks,
 reflect([
  [-4.76,-3.3,2.49,1.43,3.82],[2.62,-3.95,2.15,1.63,2.23],
  [-.82,-6.58,4.26,1.82,3.55],[4.87,-8.36,1.98,3.32,3.65],
  [-4.68,-10.44,2.22,1.88,2.28],[1.53,-10.23,1.54,1.52,2.32]
 ],[0,-12.7,1.36,2.78,3.9]),
 reflect([
  [0,-3.1,2.82,1.67,2.32],[-4.32,-5.56,1.53,3.73,3.61],
  [4.25,-5.44,2.42,1.64,3.38],[-1.12,-8.78,2.18,1.69,3.72],
  [4.21,-9.47,1.64,1.63,2.3],[-5.68,-12.7,2.93,1.42,3.88],
  [2.51,-12.7,1.39,1.39,4.48]
 ],[0,-12.7,1.63,1.63,2.17])
];
