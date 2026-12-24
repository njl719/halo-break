import { gzipSync, gunzipSync } from 'node:zlib';
import { readFileSync, writeFileSync } from 'node:fs';
import { CAST_TAG, castReader, transformMesh } from './geometry.mjs';

export function packCrew() {
  const names = ['naiwa', 'ling', 'scout', 'titan', 'pelican', 'sovereign'];
  const originals = new Map(), frames = [];
  function header(...fields) {
    const buf = Buffer.alloc(12);
    fields.forEach((n, i) => buf.writeUInt32LE(n, i * 4));
    return buf;
  }
  let total = 0;
  for (const [index, name] of names.entries()) {
    const id = index + 4;
    const original = readFileSync('public/crew/' + name + '.orb');
    total += original.length;
    const model = gunzipSync(original);
    originals.set(id, model);
    const packed = gzipSync(transformMesh(model, true), { level: 9 });
    frames.push(header(id, packed.length, model.length), packed);
  }
  const length = 12 + frames.reduce((sum, f) => sum + f.length, 0);
  const archive = Buffer.concat([header(CAST_TAG, length, names.length), ...frames]);
  const parse = castReader([...originals.keys()], gunzipSync, (id, raw) => {
    if (!originals.get(id).equals(raw)) throw Error('Mesh round-trip mismatch ' + id);
  });
  parse(archive, true);
  writeFileSync('public/crew/cast.bin', archive);
  console.log('Verified all meshes. Transfer bytes', total, 'to', archive.length);
}
