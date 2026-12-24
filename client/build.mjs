// Build from the site checkout. The checked-in bundle is the published client.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { packCrew } from './pack-crew.mjs';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
packCrew();
const parts = ['engine','optics','sound','crew','reactor','flux','terraces','campus','gardens','university','inside','arenas','blades','rain','pip','stride','gallery','costume','chuckle','gestures','photos','lineup','keepsake','action','steps','progress','finale','highlights','hud','practice','peers','room','motion','battle','atlas','panorama','courses','controls','options','interface'];
mkdirSync('work',{recursive:true});
const source = parts.map(name => '// '+name+'\n'+readFileSync('client/'+name+'.js','utf8')).join('\n');
writeFileSync('work/game-source.js',source);
await build({absWorkingDir:process.cwd(),entryPoints:['work/game-source.js'],outfile:'public/game.js',bundle:true,platform:'browser',target:'es2021',minify:true,logLevel:'info'});
