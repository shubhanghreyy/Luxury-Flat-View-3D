const fs = require('fs');
const path = require('path');
const { pool, dbAvailable } = require('./helpers');
const { listFlatIds } = require('../src/services/svgCheck.service');
const { DEMO_UNMAPPED } = require('../seed/config');

afterAll(() => pool.end());

test('every seeded flat svg_element_id exists in its floor SVG (except the deliberate demo one)', async () => {
  if (!(await dbAvailable())) return console.warn('⚠ skipped: database not seeded');
  const [rows] = await pool.query(
    `SELECT f.svg_element_id, fl.svg_path, s.slug AS society, b.slug AS building, fl.level
     FROM flats f JOIN floors fl ON fl.id=f.floor_id JOIN buildings b ON b.id=fl.building_id JOIN societies s ON s.id=b.society_id`
  );
  const cache = new Map();
  const missing = [];
  for (const r of rows) {
    if (!cache.has(r.svg_path)) {
      const file = path.join(__dirname, '..', r.svg_path);
      cache.set(r.svg_path, new Set(listFlatIds(fs.readFileSync(file, 'utf8'))));
    }
    if (!cache.get(r.svg_path).has(r.svg_element_id))
      missing.push(`${r.society}/${r.building}/L${r.level}/${r.svg_element_id}`);
  }
  expect(rows.length).toBe(175); // 2 demo societies × 72 + JK Residency 31
  expect(missing).toEqual([
    `${DEMO_UNMAPPED.society}/${DEMO_UNMAPPED.building}/L${DEMO_UNMAPPED.level}/${DEMO_UNMAPPED.dbId}`,
  ]);
});

test('JK Residency matches the brochure (31 units, duplex 601, two shops, Blender model)', async () => {
  if (!(await dbAvailable())) return console.warn('⚠ skipped: database not seeded');
  const [rows] = await pool.query(
    `SELECT f.flat_number, f.unit_type, f.bhk, f.carpet_area_sqft, f.super_area_sqft, f.price_note, b.model_path
     FROM flats f JOIN floors fl ON fl.id=f.floor_id JOIN buildings b ON b.id=fl.building_id JOIN societies s ON s.id=b.society_id
     WHERE s.slug='jk-residency'`
  );
  expect(rows).toHaveLength(31);
  const byNo = Object.fromEntries(rows.map((r) => [r.flat_number, r]));
  expect(byNo['601']).toMatchObject({
    unit_type: 'Duplex',
    bhk: 4,
    carpet_area_sqft: 1801,
    super_area_sqft: 4530,
  });
  expect(byNo['101']).toMatchObject({ bhk: 3, carpet_area_sqft: 982, super_area_sqft: 1905 });
  expect(byNo['205']).toMatchObject({ bhk: 3, super_area_sqft: 1915 });
  expect(rows.filter((r) => r.unit_type === 'Shop')).toHaveLength(2);
  expect(rows.every((r) => /Indicative/.test(r.price_note))).toBe(true);
  expect(fs.existsSync(path.join(__dirname, '..', rows[0].model_path))).toBe(true);
  const [[sky]] = await pool.query("SELECT COUNT(*) n FROM societies WHERE slug='skyline-crest'");
  expect(sky.n).toBe(0);
});
