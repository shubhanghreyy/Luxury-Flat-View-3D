const fs = require('fs/promises');
const path = require('path');
const { query } = require('../config/db');
const AppError = require('../utils/AppError');
const { slugify, parseJson } = require('../utils/json');
const { sanitiseSvg, listFlatIds, mappingReport } = require('../services/svgCheck.service');

const UPLOAD_DIR = path.join(__dirname, '../../uploads');
const json = (v) => (v === undefined ? null : JSON.stringify(v));

async function findOr404(table, id, label) {
  const [row] = await query(`SELECT * FROM ${table} WHERE id = ?`, [id]);
  if (!row) throw new AppError(404, 'NOT_FOUND', `${label} not found`);
  return row;
}

// ---------- Dashboard ----------
exports.dashboard = async (_req, res) => {
  const [totals] = await query(
    `SELECT (SELECT COUNT(*) FROM societies) societies, (SELECT COUNT(*) FROM buildings) buildings,
            (SELECT COUNT(*) FROM floors) floors, (SELECT COUNT(*) FROM flats) flats,
            (SELECT COUNT(*) FROM enquiries) enquiries, (SELECT COUNT(*) FROM enquiries WHERE status='New') new_enquiries`
  );
  const status = await query('SELECT status, COUNT(*) AS count FROM flats GROUP BY status');
  const enquiriesByDay = await query(
    `SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS day, COUNT(*) AS count FROM enquiries
     WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 13 DAY) GROUP BY day ORDER BY day`
  );
  res.json({ data: { totals, status, enquiriesByDay } });
};

// ---------- Societies ----------
exports.listSocieties = async (_req, res) => {
  const rows = await query(
    `SELECT s.*, (SELECT COUNT(*) FROM buildings b WHERE b.society_id=s.id) AS building_count FROM societies s ORDER BY s.name`
  );
  res.json({
    data: rows.map((r) => ({
      ...r,
      amenities: parseJson(r.amenities, []),
      gallery: parseJson(r.gallery, []),
    })),
  });
};
exports.createSociety = async (req, res) => {
  const b = req.body;
  const r = await query(
    `INSERT INTO societies (name, slug, city, locality, description, latitude, longitude, amenities, gallery, cover_image)
     VALUES (?,?,?,?,?,?,?,?,?,?)`,
    [
      b.name,
      b.slug || slugify(b.name),
      b.city,
      b.locality ?? null,
      b.description ?? null,
      b.latitude ?? null,
      b.longitude ?? null,
      json(b.amenities),
      json(b.gallery),
      b.cover_image ?? null,
    ]
  );
  res.status(201).json({ data: await findOr404('societies', r.insertId, 'Society') });
};
exports.updateSociety = async (req, res) => {
  await findOr404('societies', req.params.id, 'Society');
  const b = req.body;
  await query(
    `UPDATE societies SET name=?, slug=?, city=?, locality=?, description=?, latitude=?, longitude=?, amenities=?, gallery=?, cover_image=? WHERE id=?`,
    [
      b.name,
      b.slug || slugify(b.name),
      b.city,
      b.locality ?? null,
      b.description ?? null,
      b.latitude ?? null,
      b.longitude ?? null,
      json(b.amenities),
      json(b.gallery),
      b.cover_image ?? null,
      req.params.id,
    ]
  );
  res.json({ data: await findOr404('societies', req.params.id, 'Society') });
};
exports.deleteSociety = async (req, res) => {
  await findOr404('societies', req.params.id, 'Society');
  await query('DELETE FROM societies WHERE id = ?', [req.params.id]);
  res.status(204).end();
};

// ---------- Buildings ----------
exports.listBuildings = async (req, res) => {
  const params = [];
  let where = '';
  if (req.query.society_id) {
    where = 'WHERE b.society_id = ?';
    params.push(Number(req.query.society_id));
  }
  const rows = await query(
    `SELECT b.id, b.society_id, b.name, b.slug, b.total_floors, b.floor_height_m, s.name AS society_name,
       (SELECT COUNT(*) FROM floors fl WHERE fl.building_id=b.id) AS floor_count
     FROM buildings b JOIN societies s ON s.id=b.society_id ${where} ORDER BY s.name, b.name`,
    params
  );
  res.json({ data: rows });
};
exports.createBuilding = async (req, res) => {
  const b = req.body;
  const r = await query(
    `INSERT INTO buildings (society_id, name, slug, total_floors, footprint_geojson, floor_height_m) VALUES (?,?,?,?,?,?)`,
    [
      b.society_id,
      b.name,
      b.slug || slugify(b.name),
      b.total_floors,
      json(b.footprint_geojson),
      b.floor_height_m,
    ]
  );
  res.status(201).json({ data: await findOr404('buildings', r.insertId, 'Building') });
};
exports.updateBuilding = async (req, res) => {
  const existing = await findOr404('buildings', req.params.id, 'Building');
  const b = req.body;
  await query(
    `UPDATE buildings SET society_id=?, name=?, slug=?, total_floors=?, footprint_geojson=?, floor_height_m=? WHERE id=?`,
    [
      b.society_id,
      b.name,
      b.slug || slugify(b.name),
      b.total_floors,
      b.footprint_geojson === undefined
        ? json(parseJson(existing.footprint_geojson))
        : json(b.footprint_geojson),
      b.floor_height_m,
      req.params.id,
    ]
  );
  res.json({ data: await findOr404('buildings', req.params.id, 'Building') });
};
exports.deleteBuilding = async (req, res) => {
  await findOr404('buildings', req.params.id, 'Building');
  await query('DELETE FROM buildings WHERE id = ?', [req.params.id]);
  res.status(204).end();
};

// ---------- Floors ----------
exports.listFloors = async (req, res) => {
  const params = [];
  let where = '';
  if (req.query.building_id) {
    where = 'WHERE fl.building_id = ?';
    params.push(Number(req.query.building_id));
  }
  const rows = await query(
    `SELECT fl.*, b.name AS building_name, s.name AS society_name,
       (SELECT COUNT(*) FROM flats f WHERE f.floor_id=fl.id) AS flat_count
     FROM floors fl JOIN buildings b ON b.id=fl.building_id JOIN societies s ON s.id=b.society_id
     ${where} ORDER BY s.name, b.name, fl.level`,
    params
  );
  res.json({ data: rows });
};
exports.createFloor = async (req, res) => {
  const b = req.body;
  const r = await query('INSERT INTO floors (building_id, level, label) VALUES (?,?,?)', [
    b.building_id,
    b.level,
    b.label,
  ]);
  res.status(201).json({ data: await findOr404('floors', r.insertId, 'Floor') });
};
exports.updateFloor = async (req, res) => {
  await findOr404('floors', req.params.id, 'Floor');
  const b = req.body;
  await query('UPDATE floors SET building_id=?, level=?, label=? WHERE id=?', [
    b.building_id,
    b.level,
    b.label,
    req.params.id,
  ]);
  res.json({ data: await findOr404('floors', req.params.id, 'Floor') });
};
exports.deleteFloor = async (req, res) => {
  await findOr404('floors', req.params.id, 'Floor');
  await query('DELETE FROM floors WHERE id = ?', [req.params.id]);
  res.status(204).end();
};

/** Mapping report for the currently stored SVG of a floor. */
exports.floorSvgReport = async (req, res) => {
  const floor = await findOr404('floors', req.params.id, 'Floor');
  const flats = await query(
    'SELECT id, flat_number, svg_element_id FROM flats WHERE floor_id = ?',
    [floor.id]
  );
  if (!floor.svg_path) return res.json({ data: { svg_path: null, ...mappingReport([], flats) } });
  const text = await fs.readFile(
    path.join(UPLOAD_DIR, floor.svg_path.replace(/^\/uploads\//, '')),
    'utf8'
  );
  res.json({ data: { svg_path: floor.svg_path, ...mappingReport(listFlatIds(text), flats) } });
};

// POST /admin/floors/:id/svg
exports.uploadFloorSvg = async (req, res) => {
  const floor = await findOr404('floors', req.params.id, 'Floor');
  if (!req.file) throw new AppError(400, 'NO_FILE', 'Attach an SVG file in the "file" field');
  const { svg, removed } = sanitiseSvg(req.file.buffer); // throws INVALID_SVG for non-XML (e.g. renamed PNG)
  const ids = listFlatIds(svg);
  const flats = await query(
    'SELECT id, flat_number, svg_element_id FROM flats WHERE floor_id = ?',
    [floor.id]
  );
  const report = mappingReport(ids, flats);

  const filename = `floor-${floor.id}-${Date.now()}.svg`;
  await fs.mkdir(path.join(UPLOAD_DIR, 'svg'), { recursive: true });
  await fs.writeFile(path.join(UPLOAD_DIR, 'svg', filename), svg, 'utf8');
  const svgPath = `/uploads/svg/${filename}`;
  await query('UPDATE floors SET svg_path = ? WHERE id = ?', [svgPath, floor.id]);
  res.json({ data: { svg_path: svgPath, sanitised: removed, ...report } });
};

// ---------- Flats ----------
exports.listFlats = async (req, res) => {
  const where = [];
  const params = [];
  for (const [key, col] of [
    ['floor_id', 'f.floor_id'],
    ['building_id', 'fl.building_id'],
    ['society_id', 'b.society_id'],
  ]) {
    if (req.query[key]) {
      where.push(`${col} = ?`);
      params.push(Number(req.query[key]));
    }
  }
  if (req.query.status) {
    where.push('f.status = ?');
    params.push(String(req.query.status));
  }
  if (req.query.q) {
    where.push('f.flat_number LIKE ?');
    params.push(`%${req.query.q}%`);
  }
  const rows = await query(
    `SELECT f.id, f.floor_id, f.flat_number, f.svg_element_id, f.unit_type, f.bhk, f.carpet_area_sqft, f.super_area_sqft,
       f.balcony_area_sqft, f.builtup_area_sqft, f.facing, f.price_inr, f.price_note, f.status, fl.label AS floor_label, b.name AS building_name, s.name AS society_name
     FROM flats f JOIN floors fl ON fl.id=f.floor_id JOIN buildings b ON b.id=fl.building_id JOIN societies s ON s.id=b.society_id
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY s.name, b.name, fl.level, f.flat_number LIMIT 500`,
    params
  );
  res.json({ data: rows });
};
const flatValues = (b) => [
  b.floor_id,
  b.flat_number,
  b.svg_element_id,
  b.unit_type || 'Apartment',
  b.bhk,
  b.carpet_area_sqft,
  b.super_area_sqft ?? null,
  b.balcony_area_sqft ?? null,
  b.builtup_area_sqft ?? null,
  b.facing ?? null,
  b.price_inr,
  b.price_note ?? null,
  b.status,
  json(b.photos),
  b.source_ref ?? null,
];
exports.createFlat = async (req, res) => {
  const r = await query(
    `INSERT INTO flats (floor_id, flat_number, svg_element_id, unit_type, bhk, carpet_area_sqft, super_area_sqft, balcony_area_sqft,
       builtup_area_sqft, facing, price_inr, price_note, status, photos, source_ref)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    flatValues(req.body)
  );
  res.status(201).json({ data: await findOr404('flats', r.insertId, 'Flat') });
};
exports.updateFlat = async (req, res) => {
  await findOr404('flats', req.params.id, 'Flat');
  await query(
    `UPDATE flats SET floor_id=?, flat_number=?, svg_element_id=?, unit_type=?, bhk=?, carpet_area_sqft=?, super_area_sqft=?,
       balcony_area_sqft=?, builtup_area_sqft=?, facing=?, price_inr=?, price_note=?, status=?, photos=?, source_ref=? WHERE id=?`,
    [...flatValues(req.body), req.params.id]
  );
  res.json({ data: await findOr404('flats', req.params.id, 'Flat') });
};
exports.updateFlatStatus = async (req, res) => {
  await findOr404('flats', req.params.id, 'Flat');
  await query('UPDATE flats SET status = ? WHERE id = ?', [req.body.status, req.params.id]);
  res.json({ data: await findOr404('flats', req.params.id, 'Flat') });
};
exports.deleteFlat = async (req, res) => {
  await findOr404('flats', req.params.id, 'Flat');
  await query('DELETE FROM flats WHERE id = ?', [req.params.id]);
  res.status(204).end();
};

// ---------- Enquiries ----------
exports.listEnquiries = async (req, res) => {
  const params = [];
  let where = '';
  if (req.query.status) {
    where = 'WHERE e.status = ?';
    params.push(String(req.query.status));
  }
  const rows = await query(
    `SELECT e.*, DATE_FORMAT(e.preferred_visit_date, '%Y-%m-%d') AS preferred_visit_date,
       f.flat_number, b.name AS building_name, s.name AS society_name
     FROM enquiries e LEFT JOIN flats f ON f.id=e.flat_id LEFT JOIN floors fl ON fl.id=f.floor_id
     LEFT JOIN buildings b ON b.id=fl.building_id LEFT JOIN societies s ON s.id=b.society_id
     ${where} ORDER BY e.created_at DESC`,
    params
  );
  res.json({ data: rows });
};
exports.updateEnquiry = async (req, res) => {
  await findOr404('enquiries', req.params.id, 'Enquiry');
  await query('UPDATE enquiries SET status = ? WHERE id = ?', [req.body.status, req.params.id]);
  res.json({ data: await findOr404('enquiries', req.params.id, 'Enquiry') });
};

// ---------- Images ----------
exports.uploadImage = async (req, res) => {
  if (!req.file) throw new AppError(400, 'NO_FILE', 'Attach an image in the "file" field');
  res.status(201).json({ data: { url: `/uploads/images/${req.file.filename}` } });
};
