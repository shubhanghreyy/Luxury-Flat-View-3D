/**
 * JK Residency builders used by the seed steps:
 *  - buildJkAssets(): copies brochure assets + Blender GLB into server/uploads and writes clickable floor SVGs
 *  - seedJk(db): inserts the society, building, floors and units
 */
const fs = require('fs');
const path = require('path');
const { UPLOADS_DIR } = require('../config');
const {
  SOCIETY,
  FLOOR_TYPES,
  LEVELS,
  ROOMS,
  FACING,
  PRICE,
  PRICE_NOTE,
  unitNumber,
  svgId,
} = require('./data');

const ASSETS = path.join(__dirname, 'assets');
const PUBLIC_DIR = '/uploads/jk-residency';
const OUT_DIR = path.join(UPLOADS_DIR, 'jk-residency');
const BUILDING = { name: 'JK Residency Tower', slug: 'tower' };

const esc = (s) =>
  String(s).replace(
    /[<>&"]/g,
    (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]
  );
const geometry = () => JSON.parse(fs.readFileSync(path.join(ASSETS, 'geometry.json'), 'utf8'));

function centroid(poly) {
  let a = 0,
    cx = 0,
    cy = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    const f = x1 * y2 - x2 * y1;
    a += f;
    cx += (x1 + x2) * f;
    cy += (y1 + y2) * f;
  }
  a /= 2;
  return Math.abs(a) < 1e-6 ? poly[0] : [cx / (6 * a), cy / (6 * a)];
}

/** Floor SVG: brochure plan as background image + one clickable g.flat per unit. */
function floorSvg(level, label, plan, G) {
  const fl = G.floors[plan];
  const { width: W, height: H } = G.frame;
  const types = FLOOR_TYPES[plan] || {};
  const units = Object.entries(fl.units)
    .filter(([key]) => types[key])
    .map(([key, poly]) => {
      const t = types[key];
      const id = svgId(level, key);
      const num = unitNumber(level, key);
      const [cx, cy] = centroid(poly);
      const tag =
        t.unitType === 'Shop' ? 'Shop' : `${t.bhk} BHK${t.unitType === 'Duplex' ? ' Duplex' : ''}`;
      const w = Math.max(54, num.length * 7 + tag.length * 5.6 + 18);
      return (
        `<g id="${id}" class="flat" data-label="${esc(num)}" data-bhk="${t.bhk}" fill="#8fa3bf">` +
        `<polygon class="flat-bg" points="${poly.map((p) => p.join(',')).join(' ')}" fill-opacity="0.3" stroke="#5b8cc4" stroke-width="1.2" vector-effect="non-scaling-stroke"/>` +
        `<g class="flat-label" pointer-events="none"><rect x="${(cx - w / 2).toFixed(1)}" y="${(cy - 8).toFixed(1)}" width="${w.toFixed(1)}" height="16" rx="4" fill="#0b1626" fill-opacity="0.85"/>` +
        `<text x="${(cx - w / 2 + 6).toFixed(1)}" y="${(cy + 3.6).toFixed(1)}" font-family="Inter, Arial, sans-serif" font-size="9.5" font-weight="700" fill="#ffffff">${esc(num)}</text>` +
        `<text x="${(cx + w / 2 - 6).toFixed(1)}" y="${(cy + 3.6).toFixed(1)}" text-anchor="end" font-family="Inter, Arial, sans-serif" font-size="8.5" fill="#d9a441">${esc(tag)}</text></g>` +
        `</g>`
      );
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="floor-plate" data-north="up">
<title>${esc(SOCIETY.name)} · ${esc(label)}</title>
<desc>Plan from the GenX JK Residency brochure (24-04-2025). Each g.flat id maps to flats.svg_element_id.</desc>
<rect class="plate" x="0" y="0" width="${W}" height="${H}" fill="#f4f1ea"/>
<image class="plan-drawing" href="${PUBLIC_DIR}/${fl.image}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none"/>
${units}
<g class="compass" transform="translate(${W - 22} 22)" pointer-events="none"><circle r="13" fill="#0b1626" stroke="#5b8cc4"/><path d="M0 -9 L4 3 L0 1 L-4 3 Z" fill="#d9a441"/><text y="-16" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="8" fill="#0b1626" font-weight="700">N</text></g>
</svg>
`;
}

function buildJkAssets() {
  if (!fs.existsSync(path.join(ASSETS, 'geometry.json'))) {
    console.log('! JK Residency assets missing (server/seed/jk/assets) — skipping');
    return [];
  }
  const G = geometry();
  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const f of fs.readdirSync(ASSETS)) {
    if (/\.(png|jpg|glb)$/.test(f)) fs.copyFileSync(path.join(ASSETS, f), path.join(OUT_DIR, f));
  }
  // residence experience renders (server/seed/jk/blender_cinematic.py)
  const cine = path.join(ASSETS, 'cinematic');
  if (fs.existsSync(cine)) {
    fs.mkdirSync(path.join(OUT_DIR, 'cinematic'), { recursive: true });
    for (const f of fs.readdirSync(cine))
      if (/\.(jpg|webp|json|mp4)$/.test(f)) fs.copyFileSync(path.join(cine, f), path.join(OUT_DIR, 'cinematic', f));
  }
  // Cycles renders of the furnished flats (server/seed/jk/blender_build.py --render)
  const renders = path.join(ASSETS, 'renders');
  if (fs.existsSync(renders)) {
    fs.mkdirSync(path.join(OUT_DIR, 'renders'), { recursive: true });
    for (const f of fs.readdirSync(renders))
      if (f.endsWith('.jpg'))
        fs.copyFileSync(path.join(renders, f), path.join(OUT_DIR, 'renders', f));
  }
  const manifest = [];
  for (const L of LEVELS) {
    const file = `floor${L.level < 0 ? 'B' : L.level}.svg`;
    fs.writeFileSync(path.join(OUT_DIR, file), floorSvg(L.level, L.label, L.plan, G));
    manifest.push({ level: L.level, svg_path: `${PUBLIC_DIR}/${file}` });
  }
  console.log(
    `✔ JK Residency: ${manifest.length} floor SVGs + brochure assets + Blender model in server/uploads/jk-residency`
  );
  return manifest;
}

/** Layout tag (whose renders a unit uses) — same room schedule as a floor 1/3/5 unit, or its own. */
function layoutTag(plan, key) {
  const t = FLOOR_TYPES[plan]?.[key];
  if (!t || t.unitType === 'Shop') return null;
  if (plan === 'f6' && key === '01') return 'f6-01';
  const same = Object.entries(FLOOR_TYPES.f135).find(([, u]) => u.rooms === t.rooms);
  return same ? `f135-${same[0]}` : null;
}

function cinematicMeta() {
  const m = readJson(path.join('cinematic', 'cinematic.json'));
  if (!m?.hero) return null;
  const layoutOf = {};
  for (const plan of Object.keys(FLOOR_TYPES))
    layoutOf[plan] = Object.fromEntries(Object.keys(FLOOR_TYPES[plan]).map((k) => [k, layoutTag(plan, k)]));
  return { ...m, base: `${PUBLIC_DIR}/cinematic/`, layoutOf };
}

function readJson(name) {
  const f = path.join(ASSETS, name);
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
}

/**
 * Cycles renders of a furnished layout. Units on floors 2/4/6 with the same room schedule as a unit on
 * floors 1/3/5 (same brochure layout, e.g. 2bhk-03) reuse its renders; the floor-6 duplex has its own.
 */
function layoutRenders(plan, key) {
  const dir = path.join(ASSETS, 'renders');
  const rooms = FLOOR_TYPES[plan][key].rooms;
  const same = Object.entries(FLOOR_TYPES.f135).find(([, t]) => t.rooms === rooms);
  const tag = same ? `f135-${same[0]}` : `${plan}-${key}`;
  const out = [];
  for (const [view, title] of [
    ['living', 'Living room · Blender render'],
    ['dollhouse', 'Furnished layout · Blender render'],
  ]) {
    const f = `${tag}-${view}.jpg`;
    if (fs.existsSync(path.join(dir, f)))
      out.push({
        url: `${PUBLIC_DIR}/renders/${f}`,
        credit: 'Rendered in Blender (Cycles) from the brochure plan',
        license: 'Project render · furniture is illustrative',
        title,
      });
  }
  return out;
}

function indicativePrice(t, level) {
  const rate =
    t.unitType === 'Shop'
      ? PRICE.shopPerSqft
      : PRICE.residentialPerSqft + PRICE.floorRisePerSqft * Math.max(0, level - 1);
  return Math.round((t.superArea * rate) / 10000) * 10000;
}

async function seedJk(db) {
  const G = geometry();
  const photo = (file, title) => ({
    url: `${PUBLIC_DIR}/${file}`,
    credit: 'GenX Infracon (brochure)',
    license: '© GenX Infracon Pvt Ltd',
    title,
  });
  const gallery = [
    photo('render.jpg', 'Building elevation'),
    photo('cover.jpg', 'Brochure cover'),
    photo('photo-living.jpg', 'Living room'),
    photo('photo-kitchen.jpg', 'Kitchen'),
    photo('photo-bath.jpg', 'Toilet'),
    photo('photo-lounge.jpg', 'Lounge'),
  ];
  const [res] = await db.execute(
    `INSERT INTO societies (name, slug, city, locality, description, latitude, longitude, amenities, gallery, cover_image, developer, rera_number, details)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      SOCIETY.name,
      SOCIETY.slug,
      SOCIETY.city,
      SOCIETY.locality,
      SOCIETY.description,
      SOCIETY.lat,
      SOCIETY.lon,
      JSON.stringify(SOCIETY.amenities),
      JSON.stringify(gallery),
      `${PUBLIC_DIR}/render.jpg`,
      SOCIETY.developer,
      SOCIETY.rera,
      JSON.stringify({
        tagline: SOCIETY.tagline,
        specifications: SOCIETY.specifications,
        nearby: SOCIETY.nearby,
        paymentPlan: SOCIETY.paymentPlan,
        credit: SOCIETY.credit,
        locationNote: 'Approximate location (from the brochure map)',
      }),
    ]
  );
  const levels = Object.fromEntries(
    LEVELS.filter((l) => l.level >= 0).map((l) => [l.level, `L${l.level}`])
  );
  const levelPlans = Object.fromEntries(
    LEVELS.filter((l) => l.level >= 0).map((l) => [l.level, l.plan])
  );
  const plans = [...new Set(Object.values(levelPlans))];
  const furniture = readJson('furniture.json');
  const meta = {
    frame: G.frame,
    storeyHeight: 3.0,
    levels,
    extraNodes: { L7: 6 },
    centred: true,
    levelPlans,
    // furnished interiors per floor type + an eye-level camera spot per flat layout ("Walk inside")
    interiors: Object.fromEntries(
      plans
        .filter((p) => fs.existsSync(path.join(ASSETS, `jk-interior-${p}.glb`)))
        .map((p) => [p, `${PUBLIC_DIR}/jk-interior-${p}.glb`])
    ),
    views: furniture?.views || {},
    cinematic: cinematicMeta(),
  };
  const body = G.floors.f135.bodyRect;
  const s = G.frame.metersPerUnit;
  const fp = [
    [body[0][0], body[0][1]],
    [body[1][0], body[0][1]],
    [body[1][0], body[1][1]],
    [body[0][0], body[1][1]],
    [body[0][0], body[0][1]],
  ].map(([u, v]) => [
    +((u - G.frame.width / 2) * s).toFixed(2),
    +((v - G.frame.height / 2) * s).toFixed(2),
  ]);
  const [bres] = await db.execute(
    'INSERT INTO buildings (society_id, name, slug, total_floors, footprint_geojson, floor_height_m, model_path, model_meta) VALUES (?,?,?,?,?,?,?,?)',
    [
      res.insertId,
      BUILDING.name,
      BUILDING.slug,
      7,
      JSON.stringify({
        type: 'Polygon',
        units: 'metres-local',
        coordinates: [fp],
        source: 'GenX JK Residency brochure',
      }),
      3.0,
      `${PUBLIC_DIR}/jk-tower.glb`,
      JSON.stringify(meta),
    ]
  );
  let count = 0;
  for (const L of LEVELS) {
    const file = `floor${L.level < 0 ? 'B' : L.level}.svg`;
    const [fres] = await db.execute(
      'INSERT INTO floors (building_id, level, label, svg_path) VALUES (?,?,?,?)',
      [bres.insertId, L.level, L.label, `${PUBLIC_DIR}/${file}`]
    );
    const types = FLOOR_TYPES[L.plan] || {};
    for (const [key, t] of Object.entries(types)) {
      const photos =
        t.unitType === 'Shop'
          ? [photo('render.jpg', 'Building elevation')]
          : [
              ...layoutRenders(L.plan, key),
              photo('photo-living.jpg', 'Living room'),
              photo('photo-kitchen.jpg', 'Kitchen'),
              photo('photo-bath.jpg', 'Toilet'),
            ];
      await db.execute(
        `INSERT INTO flats (floor_id, flat_number, svg_element_id, unit_type, bhk, carpet_area_sqft, super_area_sqft, balcony_area_sqft, builtup_area_sqft,
           rooms, facing, price_inr, price_note, status, photos, source_ref)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          fres.insertId,
          unitNumber(L.level, key),
          svgId(L.level, key),
          t.unitType,
          t.bhk,
          t.carpet,
          t.superArea,
          t.balcony || null,
          t.builtup,
          JSON.stringify(ROOMS[t.rooms] || []),
          L.level === 0 ? 'West' : FACING[key],
          indicativePrice(t, L.level),
          PRICE_NOTE,
          'Available',
          JSON.stringify(photos),
          `brochure:GenX JK Residency 24-04-2025 · ${L.plan} · unit ${key}`,
        ]
      );
      count++;
    }
  }
  console.log(`✔ JK Residency: society, 1 building, ${LEVELS.length} floors, ${count} units`);
  return count;
}

module.exports = { buildJkAssets, seedJk, floorSvg };
