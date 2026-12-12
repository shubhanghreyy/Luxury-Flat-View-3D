/**
 * Frontend-only deploy: export every read-only API response from the running local API into static JSON
 * (client/public/snapshot/), so the built site works without the Express server or MySQL.
 *   npm run dev   (in another terminal)   →   node client/scripts/snapshot.mjs [http://localhost:5050]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const API = `${process.argv[2] || 'http://localhost:5050'}/api`;
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public/snapshot');
const get = async (u) => {
  const r = await fetch(API + u);
  if (!r.ok) throw new Error(`${r.status} ${u}`);
  return r.json();
};
const write = (u, body) => {
  const f = path.join(OUT, `${u.replace(/^\//, '')}.json`);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(body));
};

fs.rmSync(OUT, { recursive: true, force: true });
const save = async (u) => {
  const body = await get(u);
  write(u, body);
  return body;
};
await save('/stats');
await save('/societies/cities');
const all = [];
for (let page = 1; ; page++) {
  const r = await get(`/societies?page=${page}`);
  all.push(...r.data);
  if (page >= r.totalPages) break;
}
const societyFlats = {};
let nFlats = 0;
for (const s of all) {
  const soc = (await save(`/societies/${s.slug}`)).data;
  societyFlats[s.id] = [];
  for (const b of soc.buildings) {
    const bd = (await save(`/buildings/${b.id}`)).data;
    await save(`/societies/${s.slug}/buildings/${b.slug}`);
    for (const fl of bd.floors) {
      const floor = (await save(`/floors/${fl.id}`)).data;
      for (const f of floor.flats) {
        await save(`/flats/${f.id}`);
        societyFlats[s.id].push({ bhk: f.bhk, price_inr: f.price_inr, status: f.status });
        nFlats++;
      }
    }
  }
}
write('/index', { societies: all, societyFlats });
console.log(`snapshot: ${all.length} societies, ${nFlats} flats → ${OUT}`);
