/**
 * Downloads the CC0 Poly Haven sources for the landscape bake (only needed to re-run
 * blender_landscape.py; its outputs in client/public/models are committed):
 *   trees (jacaranda_tree, island_tree_02, tree_small_02, quiver_tree_02), shrub_04, street_lamp_01 (glTF 1k)
 *   sunset sky industrial_sunset_02_puresky (1k HDR for lighting + tonemapped JPG for the background)
 *
 *   node server/seed/blender/fetch_landscape.js   → server/seed/data/polyhaven/
 */
const fs = require('fs');
const path = require('path');
const { DATA_DIR } = require('../config');

const UA = { 'User-Agent': 'floor-explorer-seed/1.0 (academic mini project)' };
const OUT = path.join(DATA_DIR, 'polyhaven');
const MODELS = ['jacaranda_tree', 'island_tree_02', 'tree_small_02', 'quiver_tree_02', 'shrub_04', 'street_lamp_01'];
const SKY = 'industrial_sunset_02_puresky';

async function get(url, file) {
  if (fs.existsSync(file)) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
}
const json = async (url) => (await fetch(url, { headers: UA })).json();

(async () => {
  for (const id of MODELS) {
    const g = (await json(`https://api.polyhaven.com/files/${id}`)).gltf['1k'].gltf;
    console.log(`• ${id} (${Math.round(Object.values(g.include).reduce((a, f) => a + f.size, 0) / 1e6)} MB)`);
    const dir = path.join(OUT, id);
    await get(g.url, path.join(dir, `${id}.gltf`));
    for (const [rel, f] of Object.entries(g.include)) await get(f.url, path.join(dir, rel));
  }
  const sky = await json(`https://api.polyhaven.com/files/${SKY}`);
  console.log(`• ${SKY}`);
  await get(sky.hdri['1k'].hdr.url, path.join(OUT, `${SKY}_1k.hdr`));
  await get(sky.tonemapped.url, path.join(OUT, `${SKY}.jpg`));
  console.log(`✔ sources in ${OUT}`);
})().catch((e) => {
  console.error('! download failed:', e.message);
  process.exit(1);
});
