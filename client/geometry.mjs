// The original .orb layout interleaves 12 vertex bytes and 16-bit indices.
// Split values by significance so gzip can encode repeated differences.
// This is a reversible transformation. Mesh ordering and precision are fixed.
export const CAST_TAG = 0x32364248; // HB62, little endian

export function transformMesh(src, encode = false) {
  const dst = new Uint8Array(src.length);
  const data = new DataView(src.buffer, src.byteOffset, src.length);
  const out = new DataView(dst.buffer);
  let start = data.getUint32(0, true) + 4;
  if (start > src.length || start > 1e6) throw Error('Invalid mesh metadata');
  dst.set(src.subarray(0, start));
  const parts = JSON.parse(new TextDecoder().decode(src.subarray(4, start)));
  for (const [, , batches] of parts) {
    for (const [, n, k] of batches) {
      if (!Number.isInteger(n) || n < 0 || n > 65535 || !Number.isInteger(k) ||
          k < 0 || k % 3 || start + n * 12 + k * 2 > src.length) {
        throw Error('Invalid mesh batch');
      }
      for (let axis = 0; axis < 3; axis++) {
        const lo = start + n * axis * 2;
        let old = 0;
        for (let i = 0, p = start + axis * 2; i < n; i++, p += 12) {
          if (encode) {
            const value = data.getUint16(p, true);
            const d = (value - old) << 16 >> 16;
            const code = (d << 1) ^ (d >> 15);
            dst[lo + i] = code;
            dst[lo + i + n] = code >>> 8;
            old = value;
          } else {
            const code = src[lo + i] | (src[lo + n + i] << 8);
            old = (old + ((code >>> 1) ^ -(code & 1))) & 65535;
            out.setUint16(p, old, true);
          }
        }
      }
      for (let axis = 6; axis < 12; axis++) {
        const offset = start + n * axis;
        let old = 0;
        for (let i = 0, p = start + axis; i < n; i++, p += 12) {
          if (encode) {
            const d = (src[p] - old) << 24 >> 24;
            dst[offset + i] = (d << 1) ^ (d >> 7);
            old = src[p];
          } else {
            const code = src[offset + i];
            dst[p] = old = (old + ((code >>> 1) ^ -(code & 1))) & 255;
          }
        }
      }
      start += n * 12;
      // The exporter numbers each vertex at its first occurrence.
      let next = 0;
      for (let i = 0; i < k; i++) {
        const p = start + 2 * i;
        const value = encode ? data.getUint16(p, true) :
          next - (src[start + i] | (src[start + k + i] << 8));
        if (value < 0 || value > next || value >= n) throw Error('Invalid vertex order');
        if (encode) {
          dst[start + i] = next - value;
          dst[start + k + i] = (next - value) >>> 8;
        } else {
          out.setUint16(p, value, true);
        }
        if (value === next) next++;
      }
      start += k * 2;
    }
  }
  if (start !== src.length) throw Error('Invalid mesh length');
  return dst;
}

// fflate does not validate the gzip footer. Check each member independently
// so an interrupted or damaged transfer keeps every verified character.
const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
  for (let i = 0; i < 8; i++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  return value;
});

export function unpackMember(packed, inflate, expected) {
  if (packed.length < 18) throw Error('Missing gzip member');
  const footer = new DataView(packed.buffer, packed.byteOffset + packed.length - 8, 8);
  const size = footer.getUint32(4, true);
  if (size < 4 || size > 16 * 1024 * 1024 || (expected !== undefined && size !== expected)) {
    throw Error('Invalid expansion');
  }
  const model = inflate(packed);
  if (model.length !== size) throw Error('Short model');
  let crc = -1;
  for (let i = 0; i < model.length; i++) crc = (crc >>> 8) ^ crcTable[(crc ^ model[i]) & 255];
  if ((~crc >>> 0) !== footer.getUint32(0, true)) throw Error('Invalid model checksum');
  return model;
}

// Parse complete records as soon as the corresponding bytes arrive.
export function castReader(ids, inflate, accept) {
  const pending = new Set(ids);
  let at = 0, expected = 0;
  return (bytes, done = false) => {
    if (bytes.length < 12) {
      if (done) throw Error('Missing cast');
      return 0;
    }
    const src = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
    if (!at) {
      expected = src.getUint32(4, true);
      if (src.getUint32(0, true) !== CAST_TAG || src.getUint32(8, true) !== pending.size ||
          expected < 12 || expected > 12 * 1024 * 1024) throw Error('Invalid cast');
      at = 12;
    }
    if (bytes.length > expected) throw Error('Long cast');
    while (at + 12 <= bytes.length) {
      const id = src.getUint32(at, true), size = src.getUint32(at + 4, true);
      const raw = src.getUint32(at + 8, true);
      if (!pending.has(id) || size < 18 || at + 12 + size > expected || raw < 4 || raw > 16 * 1024 * 1024) {
        throw Error('Invalid cast entry');
      }
      if (at + 12 + size > bytes.length) break;
      const packed = bytes.subarray(at + 12, at + 12 + size);
      const model = unpackMember(packed, inflate, raw);
      accept(id, transformMesh(model));
      at += 12 + size;
      pending.delete(id);
    }
    if (done && (pending.size || at !== expected || bytes.length !== expected)) throw Error('Short cast');
    return bytes.length / expected;
  };
}
