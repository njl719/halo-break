// All client-side optics share a single zero and the same server weapon.
export const OPTICS=[
 {name:'轻环',power:2,ink:'#77ffe0'},
 {name:'星轨',power:4.7,ink:'#9ae5ff'},
 {name:'远岫',power:8,ink:'#ffcf74'}
];
const rad=Math.PI/360,base=Math.tan(76*rad);
export const fovAt=power=>Math.atan(base/power)/rad;
export const aimScale=angle=>Math.tan(angle*rad)/base;
export const lensIndex=n=>/^[012]$/.test(String(n))?Number(n):1;
export function focusPower(current,goal,dt){
 const d=Math.log(current/goal)*Math.exp(-dt*23);
 return Math.abs(d)<.0008?goal:goal*Math.exp(d)
}
export function stickGain(radius){
 if(radius<=.066)return 0;
 // Remove the hardware dead zone and preserve fine movement around it.
 return Math.min(1,(radius-.066)/(.31-.066))/radius
}
// Carry one press over the last part of a mechanical lockout. A press at
// the boundary is consumed in the simulation tick that crosses it.
export function pressTime(cooldown,equip,loading){
 return Math.max(cooldown,equip,loading)<=.15?.15:0
}
export function carryPress(buffer,dt,ready){
 if(buffer<=Number.EPSILON)return 0;
 if(buffer>dt)return buffer-dt;
 return ready?Number.EPSILON:0
}
// A small residual burst after a trackpad swipe should not change guns.
export function wheelStep(acc,e,now,zoom){
 const value=e.deltaY*(e.deltaMode===1?28:e.deltaMode===2?600:1);
 if(!Number.isFinite(value)||value===0)return 0;
 if(acc.zone!==zoom||now-acc.last>170||Math.sign(acc.total)!==Math.sign(value))acc.total=0;
 acc.zone=zoom;acc.last=now;
 if(now<acc.next)return 0;
 acc.total+=value;
 if(Math.abs(acc.total)<44)return 0;
 acc.total=0;acc.next=now+115;
 return Math.sign(value)
}
