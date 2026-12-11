/**
 * Step 3 — load everything into MySQL.
 * societies (3) → buildings (2 each, OSM footprints) → floors (Ground + 5, SVG paths)
 * → flats (6/floor = 216; BHK from the CubiCasa unit, area/price from Kaggle rows) → admin user.
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');
const dbOptions = require('../src/config/dbOptions');
const { DATA_DIR, SAMPLE_DIR, SOCIETIES, BUILDINGS, rng } = require('./config');
const { seedJk } = require('./jk/build');

const rand = rng(2026);
const FACING_BY_SLOT = ['North-West', 'North', 'North-East', 'South-West', 'South', 'South-East'];
// Flats kept "Available" so the demo script always works
const DEMO_AVAILABLE = new Set([
  'aurelia-heights:A101',
  'aurelia-heights:A102',
  'aurelia-heights:A105',
  'aurelia-heights:B204',
  'aurelia-heights:A301',
]);

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') {
      row.push(cur);
      cur = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cur);
      rows.push(row);
      row = [];
      cur = '';
    } else cur += c;
  }
  if (cur || row.length) {
    row.push(cur);
    rows.push(row);
  }
  const [header, ...data] = rows.filter((r) => r.length > 1);
  return data.map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), r[i]])));
}

/** Rows per Kaggle city name: real Kaggle CSVs if present, else bundled sample. */
function loadPriceRows() {
  const out = {};
  const kaggleDir = path.join(DATA_DIR, 'kaggle');
  for (const s of SOCIETIES) {
    const real = path.join(kaggleDir, `${s.kaggleCity}.csv`);
    if (fs.existsSync(real)) {
      out[s.kaggleCity] = parseCsv(fs.readFileSync(real, 'utf8')).map((r, i) => ({
        ...r,
        _ref: `kaggle:${s.kaggleCity}.csv#${i + 2}`,
      }));
    }
  }
  const sample = parseCsv(fs.readFileSync(path.join(SAMPLE_DIR, 'housing_sample.csv'), 'utf8'));
  for (const s of SOCIETIES) {
    if (!out[s.kaggleCity])
      out[s.kaggleCity] = sample
        .filter((r) => r.City === s.kaggleCity)
        .map((r, i) => ({ ...r, _ref: `sample:housing_sample.csv#${s.kaggleCity}-${i + 1}` }));
  }
  for (const k of Object.keys(out)) {
    out[k] = out[k]
      .map((r) => ({
        price: Number(r.Price),
        area: Number(r.Area),
        bhk: Number(r['No. of Bedrooms']),
        location: r.Location,
        ref: r._ref,
      }))
      .filter(
        (r) =>
          r.price > 500000 &&
          r.area >= 350 &&
          r.area <= 4000 &&
          r.bhk >= 1 &&
          r.bhk <= 4 &&
          r.price / r.area > 2500
      );
  }
  return out;
}

function pickRow(rows, bhk) {
  const same = rows.filter((r) => r.bhk === bhk);
  const pool = same.length ? same : rows;
  return pool[Math.floor(rand() * pool.length)];
}

function pickStatus(key) {
  if (DEMO_AVAILABLE.has(key)) return 'Available';
  const r = rand();
  return r < 0.6 ? 'Available' : r < 0.85 ? 'Booked' : 'Sold';
}

(async () => {
  const manifest = readJson(path.join(DATA_DIR, 'floor_manifest.json'), null);
  if (!manifest) throw new Error('floor_manifest.json missing — run 02_build_floor_svgs.js first');
  const footprints = readJson(path.join(DATA_DIR, 'osm_footprints.json'), {});
  const photos = readJson(path.join(DATA_DIR, 'photos.json'), { societies: {}, interiors: [] });
  const priceRows = loadPriceRows();
  const usingReal = Object.values(priceRows).some((rows) => rows[0]?.ref.startsWith('kaggle'));
  console.log(
    `• Price source: ${usingReal ? 'Kaggle CSVs' : 'bundled sample (add Kaggle data for real rows)'}`
  );

  const db = await mysql.createConnection(
    dbOptions({ database: process.env.DB_NAME || 'floor_explorer' })
  );
  await db.beginTransaction();

  const photo = (p) => ({ url: p.url, credit: p.credit, license: p.license, source: p.source });
  let flatCount = 0;
  for (const s of SOCIETIES) {
    const gallery = (photos.societies[s.slug] || []).map(photo);
    const [res] = await db.execute(
      `INSERT INTO societies (name, slug, city, locality, description, latitude, longitude, amenities, gallery, cover_image)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [
        s.name,
        s.slug,
        s.city,
        s.locality,
        s.description,
        s.lat,
        s.lon,
        JSON.stringify(s.amenities),
        JSON.stringify(gallery),
        gallery[0]?.url || null,
      ]
    );
    const societyId = res.insertId;

    for (const b of BUILDINGS) {
      const fp = (footprints[s.slug] || []).find((f) => f.building === b.slug);
      const floorsOfBuilding = manifest.filter(
        (m) => m.society === s.slug && m.building === b.slug
      );
      const [bres] = await db.execute(
        'INSERT INTO buildings (society_id, name, slug, total_floors, footprint_geojson, floor_height_m) VALUES (?,?,?,?,?,?)',
        [
          societyId,
          b.name,
          b.slug,
          floorsOfBuilding.length,
          JSON.stringify(
            fp ? { ...fp.geojson, source: fp.source, osm_url: fp.osm_url || null } : null
          ),
          3.2,
        ]
      );
      for (const fl of floorsOfBuilding) {
        const label = fl.level === 0 ? 'Ground Floor' : `Floor ${fl.level}`;
        const [fres] = await db.execute(
          'INSERT INTO floors (building_id, level, label, svg_path) VALUES (?,?,?,?)',
          [bres.insertId, fl.level, label, fl.svg_path]
        );
        for (const [slot, f] of fl.flats.entries()) {
          const row = pickRow(priceRows[s.kaggleCity], f.bhk);
          const carpet = Math.round(row.area);
          const superArea = Math.round(carpet * (1.2 + rand() * 0.1));
          const ppsf = (row.price / row.area) * s.priceFactor * (1 + 0.012 * fl.level);
          const price = Math.round((carpet * ppsf) / 10000) * 10000;
          const interiors = photos.interiors || [];
          const flatPhotos = interiors.length
            ? [0, 1, 2].map((k) => photo(interiors[(flatCount + k * 5) % interiors.length]))
            : [];
          await db.execute(
            `INSERT INTO flats (floor_id, flat_number, svg_element_id, bhk, carpet_area_sqft, super_area_sqft, facing, price_inr, status, photos, source_ref)
             VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
            [
              fres.insertId,
              f.flat_number,
              f.svg_element_id,
              f.bhk,
              carpet,
              superArea,
              FACING_BY_SLOT[slot],
              price,
              pickStatus(`${s.slug}:${f.flat_number}`),
              JSON.stringify(flatPhotos),
              `${f.unit} | ${row.ref}`,
            ]
          );
          flatCount++;
        }
      }
    }
  }

  // JK Residency (real project data from the GenX brochure)
  const jkUnits = await seedJk(db);

  // Admin user
  const email = process.env.ADMIN_SEED_EMAIL || 'admin@floorexplorer.dev';
  const password = process.env.ADMIN_SEED_PASSWORD;
  if (!password) throw new Error('ADMIN_SEED_PASSWORD missing in server/.env');
  await db.execute('INSERT INTO users (name, email, password_hash) VALUES (?,?,?)', [
    'Site Admin',
    email,
    await bcrypt.hash(password, 10),
  ]);

  // A handful of clearly-marked sample enquiries so the admin dashboard chart has data
  const [someFlats] = await db.query(
    "SELECT id FROM flats WHERE status <> 'Sold' ORDER BY id LIMIT 40"
  );
  for (let i = 0; i < 9; i++) {
    const daysAgo = Math.floor(rand() * 13);
    await db.execute(
      `INSERT INTO enquiries (flat_id, name, phone, email, preferred_visit_date, message, status, created_at)
       VALUES (?,?,?,?, DATE_ADD(CURDATE(), INTERVAL ? DAY), ?, ?, DATE_SUB(NOW(), INTERVAL ? DAY))`,
      [
        someFlats[(i * 7) % someFlats.length].id,
        `Sample Visitor ${i + 1}`,
        `98${String(45000000 + i * 1111).padStart(8, '0')}`,
        `visitor${i + 1}@example.com`,
        3 + i,
        '[seed] Sample enquiry generated by the seed script',
        ['New', 'Contacted', 'Closed'][i % 3],
        daysAgo,
      ]
    );
  }

  await db.commit();
  await db.end();
  console.log(
    `✔ Seeded ${SOCIETIES.length + 1} societies, ${SOCIETIES.length * BUILDINGS.length + 1} buildings, ${flatCount + jkUnits} units, admin ${email}\nStep 3 done.`
  );
})().catch((e) => {
  console.error('✖ Seeding failed:', e.message);
  process.exit(1);
});
