// Serialize the same game-space modules used by the renderer and Worker.
// No campus directory entries or source geodata are included.
import {writeFileSync} from 'node:fs';
import {buildings,planOf} from '../shared/interiors.mjs';
if(!process.argv[2])throw Error('Expected output file');
const blocks=buildings.map(h=>({
 id:h.id,name:h.title,family:h.kind,x:h.x,z:h.z,yaw:h.yaw,
 floors:planOf(h).floors.map(({n,y,top,parts})=>({n,y,top,
  solids:parts.map(({key,x,z,w,d,b,t,slope})=>[key,x,z,w,d,b,t,slope])}))
}));
writeFileSync(process.argv[2],JSON.stringify(blocks,(_,v)=>typeof v==='number'?+v.toFixed(6):v));
