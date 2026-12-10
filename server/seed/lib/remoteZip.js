/**
 * Minimal remote ZIP reader using HTTP Range requests (ZIP64 aware).
 * Lets the seed pull ~30 model.svg files out of the 5.4 GB CubiCasa5K archive
 * on Zenodo without downloading the whole thing.
 */
const zlib = require('zlib');

async function range(url, start, end) {
  const res = await fetch(url, { headers: { Range: `bytes=${start}-${end}`, 'User-Agent': 'floor-explorer-seed/1.0' }, redirect: 'follow' });
  if (res.status !== 206) throw new Error(`Range request failed (${res.status})`);
  const total = Number((res.headers.get('content-range') || '').split('/')[1]);
  return { buf: Buffer.from(await res.arrayBuffer()), total };
}

async function readCentralDirectory(url) {
  const { total } = await range(url, 0, 0);
  const tailLen = Math.min(total, 128 * 1024);
  const { buf: tail } = await range(url, total - tailLen, total - 1);

  const eocd = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0) throw new Error('EOCD not found');
  let cdSize = tail.readUInt32LE(eocd + 12);
  let cdOffset = tail.readUInt32LE(eocd + 16);

  if (cdOffset === 0xffffffff || cdSize === 0xffffffff) {
    const loc = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 0x06, 0x07]));
    const z64Off = Number(tail.readBigUInt64LE(loc + 8));
    const { buf: z64 } = await range(url, z64Off, z64Off + 55);
    cdSize = Number(z64.readBigUInt64LE(40));
    cdOffset = Number(z64.readBigUInt64LE(48));
  }

  const { buf: cd } = await range(url, cdOffset, cdOffset + cdSize - 1);
  const entries = [];
  let p = 0;
  while (p + 46 <= cd.length && cd.readUInt32LE(p) === 0x02014b50) {
    const method = cd.readUInt16LE(p + 10);
    let compSize = cd.readUInt32LE(p + 20);
    let size = cd.readUInt32LE(p + 24);
    const nameLen = cd.readUInt16LE(p + 28);
    const extraLen = cd.readUInt16LE(p + 30);
    const commentLen = cd.readUInt16LE(p + 32);
    let localOffset = cd.readUInt32LE(p + 42);
    const name = cd.toString('utf8', p + 46, p + 46 + nameLen);
    // ZIP64 extra field
    let e = p + 46 + nameLen;
    const eEnd = e + extraLen;
    while (e + 4 <= eEnd) {
      const id = cd.readUInt16LE(e);
      const len = cd.readUInt16LE(e + 2);
      if (id === 0x0001) {
        let q = e + 4;
        if (size === 0xffffffff) { size = Number(cd.readBigUInt64LE(q)); q += 8; }
        if (compSize === 0xffffffff) { compSize = Number(cd.readBigUInt64LE(q)); q += 8; }
        if (localOffset === 0xffffffff) { localOffset = Number(cd.readBigUInt64LE(q)); q += 8; }
      }
      e += 4 + len;
    }
    entries.push({ name, method, compSize, size, localOffset });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

async function extractEntry(url, entry) {
  const { buf: header } = await range(url, entry.localOffset, entry.localOffset + 29);
  const nameLen = header.readUInt16LE(26);
  const extraLen = header.readUInt16LE(28);
  const start = entry.localOffset + 30 + nameLen + extraLen;
  const { buf } = await range(url, start, start + entry.compSize - 1);
  if (entry.method === 0) return buf;
  if (entry.method === 8) return zlib.inflateRawSync(buf);
  throw new Error(`Unsupported compression method ${entry.method}`);
}

module.exports = { readCentralDirectory, extractEntry };
