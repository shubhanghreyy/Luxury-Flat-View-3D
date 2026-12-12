/**
 * Step 1 — download real open datasets/assets into server/seed/data (gitignored).
 *  - CubiCasa5K floor plans (CC BY-NC 4.0): ~30 model.svg files pulled from the Zenodo zip via HTTP range requests
 *  - Kaggle "Housing Prices in Metropolitan Areas of India" (needs KAGGLE_USERNAME/KAGGLE_KEY) → falls back to bundled sample
 *  - OpenStreetMap building footprints (ODbL) via Overpass API
 *  - Wikimedia Commons photos (CC BY / CC BY-SA / CC0 / PD) with author + licence
 *  - Poly Haven HDRI + concrete texture (CC0) → client/public/assets
 * Every step has an offline fallback so the demo still runs.
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { DATA_DIR, CLIENT_ASSETS, SOCIETIES, BUILDINGS } = require('./config');
const { readCentralDirectory, extractEntry } = require('./lib/remoteZip');

const UA = { 'User-Agent': 'floor-explorer-seed/1.0 (academic mini project)' };
const CUBICASA_URL = 'https://zenodo.org/records/2613548/files/cubicasa5k.zip?download=1';
const CUBICASA_COUNT = 30;
const FORCE = process.argv.includes('--force');

const write = (file, data) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(
    file,
    typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data, null, 2)
  );
};
const exists = (f) => fs.existsSync(f) && !FORCE;

async function getJson(url, opts = {}) {
  const res = await fetch(url, { ...opts, headers: { ...UA, ...(opts.headers || {}) } });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
  return res.json();
}

// ---------------------------------------------------------------- CubiCasa5K
async function cubicasa() {
  const dir = path.join(DATA_DIR, 'cubicasa');
  if (exists(dir) && fs.readdirSync(dir).filter((f) => f.endsWith('.svg')).length >= 12) {
    return console.log('• CubiCasa5K: already downloaded');
  }
  console.log('• CubiCasa5K: reading zip index from Zenodo (range requests, ~10 s)…');
  const entries = await readCentralDirectory(CUBICASA_URL);
  // Prefer "high_quality_architectural" then "high_quality"; deterministic pick (sorted, every n-th)
  const svgs = entries
    .filter(
      (e) => /\/high_quality(_architectural)?\/\d+\/model\.svg$/.test(e.name) && e.size < 400_000
    )
    .sort((a, b) => a.name.localeCompare(b.name));
  const step = Math.floor(svgs.length / 120);
  const candidates = svgs.filter((_, i) => i % step === 0);
  let saved = 0;
  for (const entry of candidates) {
    if (saved >= CUBICASA_COUNT) break;
    const text = (await extractEntry(CUBICASA_URL, entry)).toString('utf8');
    const bedrooms = (text.match(/class="Space Bedroom"/g) || []).length;
    const walls = (text.match(/class="Wall/g) || []).length;
    if (bedrooms < 1 || bedrooms > 4 || walls < 5) continue; // keep apartment-like units only
    const id = entry.name.split('/').slice(-3, -1).join('_'); // e.g. high_quality_1245
    write(path.join(dir, `${id}.svg`), text);
    saved++;
    process.stdout.write(`\r  saved ${saved}/${CUBICASA_COUNT} plans`);
  }
  console.log(`\n✔ CubiCasa5K: ${saved} real floor plans saved to seed/data/cubicasa`);
}

// ---------------------------------------------------------------- Kaggle prices
async function kaggle() {
  const dir = path.join(DATA_DIR, 'kaggle');
  if (exists(path.join(dir, 'Bangalore.csv'))) return console.log('• Kaggle: already downloaded');
  const { KAGGLE_USERNAME, KAGGLE_KEY } = process.env;
  if (!KAGGLE_USERNAME || !KAGGLE_KEY) {
    console.log(
      '! Kaggle: no credentials — using bundled sample (seed/data/sample/housing_sample.csv).\n' +
        '  For the real dataset either:\n' +
        '   a) add KAGGLE_USERNAME and KAGGLE_KEY to server/.env (kaggle.com → Settings → Create New Token), or\n' +
        '   b) download https://www.kaggle.com/datasets/ruchi798/housing-prices-in-metropolitan-areas-of-india\n' +
        '      and place Bangalore.csv, Mumbai.csv, Hyderabad.csv in server/seed/data/kaggle/'
    );
    return;
  }
  console.log('• Kaggle: downloading Housing Prices in Metropolitan Areas of India…');
  const res = await fetch(
    'https://www.kaggle.com/api/v1/datasets/download/ruchi798/housing-prices-in-metropolitan-areas-of-india',
    {
      headers: {
        ...UA,
        Authorization: `Basic ${Buffer.from(`${KAGGLE_USERNAME}:${KAGGLE_KEY}`).toString('base64')}`,
      },
    }
  );
  if (!res.ok) throw new Error(`Kaggle download failed: ${res.status}`);
  const zip = path.join(dir, 'dataset.zip');
  write(zip, Buffer.from(await res.arrayBuffer()));
  execFileSync('unzip', ['-o', '-j', zip, '-d', dir], { stdio: 'ignore' });
  console.log('✔ Kaggle: CSVs extracted to seed/data/kaggle');
}

// ---------------------------------------------------------------- OSM footprints
function toLocalMetres(geometry) {
  const lat0 = geometry.reduce((s, p) => s + p.lat, 0) / geometry.length;
  const lon0 = geometry.reduce((s, p) => s + p.lon, 0) / geometry.length;
  const mLat = 111_320;
  const mLon = 111_320 * Math.cos((lat0 * Math.PI) / 180);
  return geometry.map((p) => [
    +((p.lon - lon0) * mLon).toFixed(2),
    +(-(p.lat - lat0) * mLat).toFixed(2),
  ]);
}
function polyArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    a += x1 * y2 - x2 * y1;
  }
  return Math.abs(a / 2);
}
async function osm() {
  const file = path.join(DATA_DIR, 'osm_footprints.json');
  if (exists(file)) return console.log('• OSM: already downloaded');
  const out = {};
  for (const s of SOCIETIES) {
    console.log(`• OSM: fetching apartment footprints near ${s.locality}, ${s.city}…`);
    const q = `[out:json][timeout:30];way["building"="apartments"](around:1500,${s.lat},${s.lon});out geom 60;`;
    let ways = [];
    try {
      let json = await overpass(q);
      if ((json.elements || []).length < 4) {
        // Many Mumbai towers are tagged building=residential/yes with building:levels
        const q2 = `[out:json][timeout:30];(way["building"~"^(apartments|residential)$"](around:2500,${s.lat},${s.lon});way["building"]["building:levels"~"^([7-9]|[1-9][0-9])$"](around:2500,${s.lat},${s.lon}););out geom 80;`;
        json = await overpass(q2);
      }
      ways = (json.elements || [])
        .filter((w) => w.geometry && w.geometry.length >= 5 && w.geometry.length <= 14)
        .map((w) => {
          const pts = toLocalMetres(w.geometry.slice(0, -1));
          return {
            osm_id: w.id,
            pts,
            area: polyArea(pts),
            centroid: [w.geometry[0].lat, w.geometry[0].lon],
          };
        })
        .filter((w) => w.area > 350 && w.area < 2500)
        .sort((a, b) => b.area - a.area);
    } catch (e) {
      console.log(`  ! Overpass failed (${e.message}) — using rectangular fallback`);
    }
    out[s.slug] = BUILDINGS.map((b, i) => {
      const w = ways[i];
      if (!w)
        return {
          building: b.slug,
          source: 'fallback-rectangle',
          geojson: rectFootprint(30 + i * 4, 20),
        };
      return {
        building: b.slug,
        source: `OpenStreetMap way ${w.osm_id}`,
        osm_url: `https://www.openstreetmap.org/way/${w.osm_id}`,
        area_m2: Math.round(w.area),
        geojson: {
          type: 'Polygon',
          units: 'metres-local',
          coordinates: [[...w.pts, w.pts[0]]],
          osm_id: w.osm_id,
        },
      };
    });
    await new Promise((r) => setTimeout(r, 1500)); // be polite to Overpass
  }
  write(file, out);
  console.log('✔ OSM: footprints saved to seed/data/osm_footprints.json');
}
const OVERPASS_MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];
async function overpass(q) {
  let last;
  for (let attempt = 0; attempt < 6; attempt++) {
    const url = OVERPASS_MIRRORS[attempt % OVERPASS_MIRRORS.length];
    try {
      return await getJson(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(q)}`,
      });
    } catch (e) {
      last = e;
      await new Promise((r) => setTimeout(r, 3000 * (attempt + 1)));
    }
  }
  throw last;
}
function rectFootprint(w, d) {
  const c = [
    [-w / 2, -d / 2],
    [w / 2, -d / 2],
    [w / 2, d / 2],
    [-w / 2, d / 2],
    [-w / 2, -d / 2],
  ];
  return { type: 'Polygon', units: 'metres-local', coordinates: [c] };
}

// ---------------------------------------------------------------- Wikimedia photos
const OK_LICENSES = /^(CC0|Public domain|CC BY(-SA)? \d\.\d|CC BY(-SA)? \d\.\d [A-Za-z]+)$/i;
const strip = (h) =>
  String(h || '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
async function commonsSearch(term, limit = 12) {
  const url =
    'https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6' +
    `&gsrsearch=${encodeURIComponent(`${term} filetype:bitmap`)}&gsrlimit=${limit}&prop=imageinfo&iiprop=url|extmetadata|size&iiurlwidth=1280`;
  const json = await getJson(url);
  return Object.values(json.query?.pages || {})
    .sort((a, b) => a.index - b.index)
    .map((p) => {
      const ii = p.imageinfo?.[0];
      const m = ii?.extmetadata || {};
      return {
        url: ii?.thumburl,
        width: ii?.width,
        height: ii?.height,
        credit: strip(m.Artist?.value) || 'Unknown author',
        license: strip(m.LicenseShortName?.value),
        source: ii?.descriptionurl,
        title: p.title,
      };
    })
    .filter((p) => p.url && p.width >= p.height && OK_LICENSES.test(p.license));
}
async function photos() {
  const file = path.join(DATA_DIR, 'photos.json');
  if (exists(file)) return console.log('• Photos: already downloaded');
  const out = { societies: {}, interiors: [] };
  try {
    for (const s of SOCIETIES) {
      console.log(`• Wikimedia Commons: photos for ${s.city}…`);
      let list = await commonsSearch(s.photoQuery);
      if (list.length < 3) list = list.concat(await commonsSearch(`${s.city} apartments`));
      out.societies[s.slug] = list.slice(0, 5);
    }
    for (const term of [
      'apartment living room interior',
      'modern kitchen interior',
      'bedroom interior apartment',
    ]) {
      out.interiors.push(...(await commonsSearch(term, 10)).slice(0, 4));
    }
    write(file, out);
    console.log(
      '✔ Photos: metadata saved to seed/data/photos.json (images hot-linked from Wikimedia with credits)'
    );
  } catch (e) {
    console.log(
      `! Wikimedia Commons unavailable (${e.message}) — the app will show generated placeholders`
    );
  }
}

// ---------------------------------------------------------------- Poly Haven
async function polyhaven() {
  const hdr = path.join(CLIENT_ASSETS, 'hdri', 'potsdamer_platz_1k.hdr');
  const tex = path.join(CLIENT_ASSETS, 'textures', 'concrete_diff_1k.jpg');
  try {
    if (!exists(hdr)) {
      console.log('• Poly Haven: downloading 1k HDRI (potsdamer_platz, CC0)…');
      const files = await getJson('https://api.polyhaven.com/files/potsdamer_platz');
      const res = await fetch(files.hdri['1k'].hdr.url, { headers: UA });
      write(hdr, Buffer.from(await res.arrayBuffer()));
    }
    if (!exists(tex)) {
      console.log('• Poly Haven: downloading concrete texture (concrete_wall_008, CC0)…');
      const files = await getJson('https://api.polyhaven.com/files/concrete_wall_008');
      const res = await fetch(files.Diffuse['1k'].jpg.url, { headers: UA });
      write(tex, Buffer.from(await res.arrayBuffer()));
    }
    // sky panorama (society + interior views) and ground textures for the society panorama
    const sky = path.join(CLIENT_ASSETS, 'hdri', 'sky_2k.hdr');
    if (!exists(sky)) {
      console.log(
        '• Poly Haven: downloading 2k sky HDRI (kloofendal_48d_partly_cloudy_puresky, CC0)…'
      );
      const files = await getJson(
        'https://api.polyhaven.com/files/kloofendal_48d_partly_cloudy_puresky'
      );
      const res = await fetch(files.hdri['2k'].hdr.url, { headers: UA });
      write(sky, Buffer.from(await res.arrayBuffer()));
    }
    for (const [id, name] of [
      ['leafy_grass', 'grass_diff_1k.jpg'],
      ['asphalt_02', 'asphalt_diff_1k.jpg'],
      ['hexagonal_concrete_paving', 'paving_diff_1k.jpg'],
    ]) {
      const f = path.join(CLIENT_ASSETS, 'textures', name);
      if (exists(f)) continue;
      console.log(`• Poly Haven: downloading ${id} texture (CC0)…`);
      const files = await getJson(`https://api.polyhaven.com/files/${id}`);
      const key = Object.keys(files).find((k) => /^(diffuse|diff|albedo|color)$/i.test(k));
      const res = await fetch(files[key]['1k'].jpg.url, { headers: UA });
      write(f, Buffer.from(await res.arrayBuffer()));
    }
    // PBR detail (normal + roughness) for the landscape: grass, road and paving
    for (const [id, base] of [
      ['leafy_grass', 'grass'],
      ['asphalt_02', 'asphalt'],
      ['hexagonal_concrete_paving', 'paving'],
    ]) {
      for (const [re, suffix] of [
        [/^nor_gl$/i, 'nor'],
        [/^rough(ness)?$/i, 'rough'],
      ]) {
        const f = path.join(CLIENT_ASSETS, 'textures', `${base}_${suffix}_1k.jpg`);
        if (exists(f)) continue;
        const files = await getJson(`https://api.polyhaven.com/files/${id}`);
        const key = Object.keys(files).find((k) => re.test(k));
        if (!key) continue;
        console.log(`• Poly Haven: downloading ${id} ${suffix} map (CC0)…`);
        const res = await fetch(files[key]['1k'].jpg.url, { headers: UA });
        write(f, Buffer.from(await res.arrayBuffer()));
      }
    }
    console.log('✔ Poly Haven: assets in client/public/assets');
  } catch (e) {
    console.log(`! Poly Haven unavailable (${e.message}) — 3D scene falls back to plain lighting`);
  }
}

// ---------------------------------------------------------------- LICENSES.md
function writeLicenses() {
  const read = (f, fb) => {
    try {
      return JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8'));
    } catch {
      return fb;
    }
  };
  // only list sources for the societies that are still configured (cached data may hold removed ones)
  const keep = new Set(SOCIETIES.map((x) => x.slug));
  const only = (o) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => keep.has(k)));
  const osmData = only(read('osm_footprints.json', {}));
  const photoRaw = read('photos.json', { societies: {}, interiors: [] });
  const photoData = { ...photoRaw, societies: only(photoRaw.societies) };
  const cubiDir = path.join(DATA_DIR, 'cubicasa');
  const plans = fs.existsSync(cubiDir)
    ? fs
        .readdirSync(cubiDir)
        .filter((f) => f.endsWith('.svg'))
        .map((f) => f.replace('.svg', ''))
    : [];
  const realKaggle = fs.existsSync(path.join(DATA_DIR, 'kaggle', 'Bangalore.csv'));
  const cell = (t) =>
    String(t || '')
      .replace(/\|/g, '/')
      .slice(0, 80);
  const md = `# Data & asset licences

_Generated by \`server/seed/01_download_datasets.js\` on ${new Date().toISOString().slice(0, 10)}. All licences were checked on the source pages. This project is an academic, non-commercial VTU mini project._

| Source | Licence | Used for |
|---|---|---|
| [CubiCasa5K](https://zenodo.org/records/2613548) (Kalervo et al., 2019, CubiCasa) | **CC BY-NC 4.0** (non-commercial) | ${plans.length} real apartment plans (\`model.svg\`) composed into the floor plates |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) via Overpass API | **ODbL 1.0**, © OpenStreetMap contributors | Building footprints for the 3D towers; map tiles |
| [Housing Prices in Metropolitan Areas of India](https://www.kaggle.com/datasets/ruchi798/housing-prices-in-metropolitan-areas-of-india) (Kaggle, ruchi798) | See dataset page | Price / area / BHK rows${realKaggle ? ' (downloaded)' : ' — **not downloaded on this machine; the illustrative fallback in `sample/housing_sample.csv` was used**'} |
| [Poly Haven](https://polyhaven.com/license) — HDRIs *Potsdamer Platz*, *Kloofendal 48d Partly Cloudy (Pure Sky)*; textures *Concrete Wall 008*, *Leafy Grass*, *Asphalt 02*, *Hexagonal Concrete Paving*, and (in Blender, \`server/seed/blender/textures\`) *Laminate Floor 02*, *Floor Tiles 08*, *American Walnut Veneer*, *Denim Fabric* (→ fabric_weave), *Granite Tile 03*, *Grey Plaster* (→ plaster_neutral), *Brown Leather*; for the home-page Cycles renders (\`server/seed/blender/landscape.py\`) the HDRI *Industrial Sunset 02 (Pure Sky)* and models *Island Tree 02*, *Quiver Tree 02*, *Shrub 04*, *Street Lamp 01*; tile textures *vitrified_tile* / *antiskid_tile* are generated by \`make_textures.py\` | **CC0** | 3D lighting, sky panorama, floors, furniture and facade materials |
| [Wikimedia Commons](https://commons.wikimedia.org) | Per file (below) | Society and interior photos (hot-linked with credit) |
| **GenX Infracon — JK Residency brochure** (24-04-2025) | © GenX Infracon Pvt Ltd | JK Residency data, floor plans, render and photos (\`server/seed/jk/assets\`, extracted by \`jk/extract_brochure.py\`) |

Trees in the 3D scene are procedural low-poly meshes made in code, so they carry no third-party licence. The JK Residency 3D model (\`jk-tower.glb\`) is generated in Blender by \`jk/blender_build.py\` from the brochure's vector floor plans.

## CubiCasa5K plans used
${plans.map((p) => `\`${p}\``).join(', ') || '_none (offline fallback units were generated)_'}

## OpenStreetMap footprints
| Society | Building | Source |
|---|---|---|
${Object.entries(osmData)
  .flatMap(([soc, list]) =>
    list.map(
      (b) => `| ${soc} | ${b.building} | ${b.osm_url ? `[${b.source}](${b.osm_url})` : b.source} |`
    )
  )
  .join('\n')}

## Photos (Wikimedia Commons)
| File | Author | Licence |
|---|---|---|
${[...Object.values(photoData.societies).flat(), ...photoData.interiors].map((p) => `| [${cell(p.title.replace('File:', ''))}](${p.source}) | ${cell(p.credit)} | ${p.license} |`).join('\n')}
`;
  write(path.join(DATA_DIR, 'LICENSES.md'), md);
  console.log('✔ LICENSES.md written to seed/data/LICENSES.md');
}

(async () => {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  for (const [name, step] of [
    ['CubiCasa5K', cubicasa],
    ['Kaggle', kaggle],
    ['OSM', osm],
    ['Photos', photos],
    ['Poly Haven', polyhaven],
  ]) {
    try {
      await step();
    } catch (e) {
      console.log(`! ${name} step failed: ${e.message} — continuing with fallback`);
    }
  }
  writeLicenses();
  console.log('Step 1 done.\n');
})();
