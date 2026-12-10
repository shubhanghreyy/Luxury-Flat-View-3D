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
    if (!cache.get(r.svg_path).has(r.svg_element_id)) missing.push(`${r.society}/${r.building}/L${r.level}/${r.svg_element_id}`);
  }
  expect(rows.length).toBe(216);
  expect(missing).toEqual([`${DEMO_UNMAPPED.society}/${DEMO_UNMAPPED.building}/L${DEMO_UNMAPPED.level}/${DEMO_UNMAPPED.dbId}`]);
});
