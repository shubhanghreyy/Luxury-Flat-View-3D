/**
 * Step 2 — compose CubiCasa5K apartment units into floor-plate SVGs.
 *
 * Layout per floor (matches the synopsis slides): a central corridor with 2 lifts and
 * 2 staircases, 3 flats above and 3 below. Each flat slot holds one real CubiCasa unit
 * (rooms + walls, original class names kept: "Space Bedroom", "Wall" …) wrapped in
 *   <g id="flat-A101" class="flat" data-label="A101"> … </g>
 * The id is the key that maps the shape to flats.svg_element_id in the database.
 */
const fs = require('fs');
const path = require('path');
const { DOMParser } = require('@xmldom/xmldom');
const xpath = require('xpath');
const { buildJkAssets } = require('./jk/build');
const {
  DATA_DIR,
  UPLOADS_DIR,
  SOCIETIES,
  BUILDINGS,
  FLOOR_LEVELS,
  FLATS_PER_FLOOR,
  DEMO_UNMAPPED,
  flatNumber,
} = require('./config');

const W = 1200;
const H = 780;
const M = 20;
const CORRIDOR_H = 90;
const SLOT_H = (H - 2 * M - CORRIDOR_H) / 2; // 325
const GAP = 10;
const SLOT_W = (W - 2 * M - 2 * GAP) / 3;

const esc = (s) =>
  String(s).replace(
    /[<>&"]/g,
    (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]
  );

// ------------------------------------------------------------ unit extraction
function parsePoints(str) {
  const nums = String(str)
    .trim()
    .split(/[\s,]+/)
    .map(Number)
    .filter((n) => !Number.isNaN(n));
  const pts = [];
  for (let i = 0; i + 1 < nums.length; i += 2) pts.push([nums[i], nums[i + 1]]);
  return pts;
}

function loadCubicasaUnit(file) {
  const text = fs.readFileSync(file, 'utf8');
  const doc = new DOMParser({ onError: () => {} }).parseFromString(text, 'image/svg+xml');
  const plan =
    xpath.select("(//*[local-name()='g'][contains(@class,'Floorplan')])[1]", doc)[0] ||
    doc.documentElement;
  const rooms = [];
  const walls = [];
  const pick = (cls) =>
    xpath.select(`.//*[local-name()='g'][starts-with(@class,'${cls}')]`, plan).map((g) => {
      const poly = xpath.select("./*[local-name()='polygon']", g)[0];
      return poly
        ? { cls: g.getAttribute('class'), pts: parsePoints(poly.getAttribute('points')) }
        : null;
    });
  for (const r of pick('Space ')) if (r && r.pts.length >= 3) rooms.push(r);
  for (const w of pick('Wall')) if (w && w.pts.length >= 3) walls.push(w);
  const all = [...rooms, ...walls].flatMap((s) => s.pts);
  if (!all.length) return null;
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  const bbox = {
    x: Math.min(...xs),
    y: Math.min(...ys),
    w: Math.max(...xs) - Math.min(...xs),
    h: Math.max(...ys) - Math.min(...ys),
  };
  const bedrooms = rooms.filter((r) => /\bBedroom\b/.test(r.cls)).length;
  return {
    id: `cubicasa:${path.basename(file, '.svg')}`,
    rooms,
    walls,
    bbox,
    bedrooms: Math.min(4, Math.max(1, bedrooms)),
  };
}

/** Offline fallback: CubiCasa-style procedural unit (only used if no CubiCasa files exist). */
function fallbackUnit(i) {
  const bedrooms = 1 + (i % 4);
  const w = 600 + bedrooms * 120;
  const h = 480;
  const rooms = [
    {
      cls: 'Space LivingRoom',
      pts: [
        [0, 0],
        [w * 0.45, 0],
        [w * 0.45, h * 0.6],
        [0, h * 0.6],
      ],
    },
    {
      cls: 'Space Kitchen',
      pts: [
        [0, h * 0.6],
        [w * 0.25, h * 0.6],
        [w * 0.25, h],
        [0, h],
      ],
    },
    {
      cls: 'Space Bath',
      pts: [
        [w * 0.25, h * 0.6],
        [w * 0.45, h * 0.6],
        [w * 0.45, h],
        [w * 0.25, h],
      ],
    },
  ];
  const bw = (w * 0.55) / bedrooms;
  for (let b = 0; b < bedrooms; b++) {
    const x0 = w * 0.45 + b * bw;
    rooms.push({
      cls: 'Space Bedroom',
      pts: [
        [x0, 0],
        [x0 + bw, 0],
        [x0 + bw, h],
        [x0, h],
      ],
    });
  }
  const t = 8;
  const walls = [
    [
      [0, 0],
      [w, 0],
      [w, t],
      [0, t],
    ],
    [
      [0, h - t],
      [w, h - t],
      [w, h],
      [0, h],
    ],
    [
      [0, 0],
      [t, 0],
      [t, h],
      [0, h],
    ],
    [
      [w - t, 0],
      [w, 0],
      [w, h],
      [w - t, h],
    ],
  ].map((pts) => ({ cls: 'Wall External', pts }));
  return { id: `generated:unit-${i}`, rooms, walls, bbox: { x: 0, y: 0, w, h }, bedrooms };
}

function loadUnits() {
  const dir = path.join(DATA_DIR, 'cubicasa');
  const files = fs.existsSync(dir)
    ? fs
        .readdirSync(dir)
        .filter((f) => f.endsWith('.svg'))
        .sort()
    : [];
  const units = files.map((f) => loadCubicasaUnit(path.join(dir, f))).filter(Boolean);
  if (units.length) {
    console.log(`• Using ${units.length} CubiCasa5K units`);
    return units;
  }
  console.log(
    '! No CubiCasa5K units found — using generated fallback units (run 01_download_datasets.js)'
  );
  return Array.from({ length: 12 }, (_, i) => fallbackUnit(i));
}

// ------------------------------------------------------------ rendering
const fmt = (n) => +n.toFixed(2);
const ptsAttr = (pts) => pts.map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' ');

function renderUnit(unit, slot) {
  const pad = 14;
  const labelH = 0;
  const availW = slot.w - 2 * pad;
  const availH = slot.h - 2 * pad - labelH;
  const portraitUnit = unit.bbox.h > unit.bbox.w;
  const rotate = portraitUnit; // slots are landscape → rotate portrait units 90°
  const uw = rotate ? unit.bbox.h : unit.bbox.w;
  const uh = rotate ? unit.bbox.w : unit.bbox.h;
  const k = Math.min(availW / uw, availH / uh);
  const cx = slot.x + slot.w / 2;
  const cy = slot.y + pad + labelH + availH / 2;
  const ucx = unit.bbox.x + unit.bbox.w / 2;
  const ucy = unit.bbox.y + unit.bbox.h / 2;
  const transform = `translate(${fmt(cx)} ${fmt(cy)}) scale(${k.toFixed(5)})${rotate ? ' rotate(90)' : ''} translate(${fmt(-ucx)} ${fmt(-ucy)})`;
  const rooms = unit.rooms
    .map(
      (r) =>
        `<polygon class="${esc(r.cls)}" points="${ptsAttr(r.pts)}" fill-opacity="${/Bath|Closet|Undefined|Outdoor|Draught|Entry/.test(r.cls) ? 0.32 : 0.62}" stroke="#0b1626" stroke-width="1" vector-effect="non-scaling-stroke"/>`
    )
    .join('');
  const walls = unit.walls
    .map((w) => `<polygon class="${esc(w.cls)}" points="${ptsAttr(w.pts)}" fill="#16202e"/>`)
    .join('');
  return `<g class="unit" data-source="${esc(unit.id)}" transform="${transform}">${rooms}${walls}</g>`;
}

function renderFlat({ svgId, label, bhk, unit, slot, top }) {
  const ly = top ? slot.y + 8 : slot.y + slot.h - 30;
  return (
    `<g id="${esc(svgId)}" class="flat" data-label="${esc(label)}" data-bhk="${bhk}" fill="#8fa3bf">` +
    `<rect class="flat-bg" x="${fmt(slot.x)}" y="${fmt(slot.y)}" width="${fmt(slot.w)}" height="${fmt(slot.h)}" rx="8" fill-opacity="0.16" stroke="#5b8cc4" stroke-width="1.5"/>` +
    renderUnit(unit, slot) +
    `<g class="flat-label" pointer-events="none"><rect x="${fmt(slot.x + 8)}" y="${fmt(ly)}" width="92" height="22" rx="5" fill="#0b1626" fill-opacity="0.85"/>` +
    `<text x="${fmt(slot.x + 14)}" y="${fmt(ly + 15.5)}" font-family="Inter, Arial, sans-serif" font-size="12" font-weight="700" fill="#ffffff">${esc(label)}</text>` +
    `<text x="${fmt(slot.x + 56)}" y="${fmt(ly + 15.5)}" font-family="Inter, Arial, sans-serif" font-size="11" fill="#d9a441">${bhk} BHK</text></g>` +
    `</g>`
  );
}

function renderCore() {
  const y = M + SLOT_H;
  const cx = W / 2;
  const text = (x, yy, t, size = 12, fill = '#c7d2e0') =>
    `<text x="${x}" y="${yy}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="${size}" font-weight="600" fill="${fill}" letter-spacing="1">${t}</text>`;
  const stair = (x) => {
    let steps = '';
    for (let i = 1; i < 8; i++)
      steps += `<line x1="${x + i * 10}" y1="${y + 10}" x2="${x + i * 10}" y2="${y + CORRIDOR_H - 10}" stroke="#5b8cc4" stroke-opacity="0.6"/>`;
    return `<g class="core stair"><rect x="${x}" y="${y + 10}" width="80" height="${CORRIDOR_H - 20}" fill="#1e3048" stroke="#5b8cc4"/>${steps}${text(x + 40, y + CORRIDOR_H / 2 + 4, 'STAIRS', 10, '#ffffff')}</g>`;
  };
  const lift = (x) =>
    `<g class="core lift"><rect x="${x}" y="${y + 14}" width="62" height="${CORRIDOR_H - 28}" fill="#1e3048" stroke="#d9a441"/>` +
    `<line x1="${x}" y1="${y + 14}" x2="${x + 62}" y2="${y + CORRIDOR_H - 14}" stroke="#d9a441" stroke-opacity="0.5"/><line x1="${x + 62}" y1="${y + 14}" x2="${x}" y2="${y + CORRIDOR_H - 14}" stroke="#d9a441" stroke-opacity="0.5"/>${text(x + 31, y + CORRIDOR_H / 2 + 4, 'LIFT', 10, '#ffffff')}</g>`;
  return (
    `<g class="corridor"><rect x="${M}" y="${y}" width="${W - 2 * M}" height="${CORRIDOR_H}" fill="#24364f"/>` +
    `${text(cx - 230, y + CORRIDOR_H / 2 + 4, 'CORRIDOR')}${text(cx + 230, y + CORRIDOR_H / 2 + 4, 'CORRIDOR')}</g>` +
    stair(M + 10) +
    stair(W - M - 90) +
    lift(cx - 70) +
    lift(cx + 8)
  );
}

function slots() {
  const out = [];
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      out.push({
        x: M + col * (SLOT_W + GAP),
        y: row === 0 ? M : M + SLOT_H + CORRIDOR_H,
        w: SLOT_W,
        h: SLOT_H,
        top: row === 0,
      });
    }
  }
  return out;
}

function buildFloorSvg({ title, flats }) {
  const body = flats
    .map((f, i) => renderFlat({ ...f, slot: slots()[i], top: slots()[i].top }))
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="floor-plate">
<title>${esc(title)}</title>
<desc>Floor plate composed from CubiCasa5K units (CC BY-NC 4.0). Each g.flat id maps to flats.svg_element_id.</desc>
<rect class="plate" x="0" y="0" width="${W}" height="${H}" rx="14" fill="#0f1d31"/>
${renderCore()}
${body}
<g class="compass" transform="translate(${W - 48} ${H - 48})" pointer-events="none"><circle r="18" fill="#0b1626" stroke="#5b8cc4"/><path d="M0 -13 L5 3 L0 0 L-5 3 Z" fill="#d9a441"/><text y="-21" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="9" fill="#c7d2e0">N</text></g>
</svg>
`;
}

// ------------------------------------------------------------ main
(function main() {
  const units = loadUnits();
  const outDir = path.join(UPLOADS_DIR, 'svg');
  fs.mkdirSync(outDir, { recursive: true });
  for (const f of fs.readdirSync(outDir))
    if (f.endsWith('.svg')) fs.unlinkSync(path.join(outDir, f));

  const manifest = [];
  let count = 0;
  SOCIETIES.forEach((s, si) => {
    BUILDINGS.forEach((b, bi) => {
      FLOOR_LEVELS.forEach((level) => {
        const flats = [];
        for (let slot = 0; slot < FLATS_PER_FLOOR; slot++) {
          const unit = units[(si * 11 + bi * 5 + level * 7 + slot * 3) % units.length];
          const label = flatNumber(b.prefix, level, slot);
          let svgId = `flat-${label}`;
          const dbId = svgId;
          const isDemo =
            s.slug === DEMO_UNMAPPED.society &&
            b.slug === DEMO_UNMAPPED.building &&
            level === DEMO_UNMAPPED.level &&
            dbId === DEMO_UNMAPPED.dbId;
          if (isDemo) svgId = DEMO_UNMAPPED.svgId; // deliberate mismatch for the admin "unmapped" demo
          flats.push({ svgId, dbId, label, bhk: unit.bedrooms, unit });
        }
        const file = `${s.slug}-${b.slug}-floor${level}.svg`;
        const title = `${s.name} · ${b.name} · ${level === 0 ? 'Ground Floor' : `Floor ${level}`}`;
        fs.writeFileSync(path.join(outDir, file), buildFloorSvg({ title, flats }));
        manifest.push({
          society: s.slug,
          building: b.slug,
          level,
          svg_path: `/uploads/svg/${file}`,
          flats: flats.map((f) => ({
            flat_number: f.label,
            svg_element_id: f.dbId,
            svg_id_in_file: f.svgId,
            bhk: f.bhk,
            unit: f.unit.id,
          })),
        });
        count++;
      });
    });
  });
  fs.writeFileSync(path.join(DATA_DIR, 'floor_manifest.json'), JSON.stringify(manifest, null, 2));

  // Demo files for the admin upload walkthrough
  const demoDir = path.join(__dirname, 'demo');
  fs.mkdirSync(demoDir, { recursive: true });
  const demoSrc = manifest.find(
    (m) =>
      m.society === DEMO_UNMAPPED.society &&
      m.building === DEMO_UNMAPPED.building &&
      m.level === DEMO_UNMAPPED.level
  );
  fs.copyFileSync(
    path.join(UPLOADS_DIR, demoSrc.svg_path.replace('/uploads/', '')),
    path.join(demoDir, 'aurelia-tower-a-floor1-missing-id.svg')
  );
  const png1x1 = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64'
  );
  fs.writeFileSync(path.join(demoDir, 'photo-renamed.svg'), png1x1);
  fs.writeFileSync(path.join(demoDir, 'photo.png'), png1x1);
  fs.writeFileSync(
    path.join(demoDir, 'malicious.svg'),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><script>alert('xss')</script><g id="flat-A101" class="flat" onclick="alert(1)"><rect width="50" height="50"/></g><a href="javascript:alert(2)"><text y="80">x</text></a></svg>\n`
  );
  console.log(
    `✔ Built ${count} floor-plate SVGs in server/uploads/svg (+ demo files in server/seed/demo)`
  );
  buildJkAssets();
  console.log('Step 2 done.\n');
})();
