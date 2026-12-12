const { query } = require('../config/db');
const AppError = require('../utils/AppError');
const { parseJson } = require('../utils/json');

const PAGE_SIZE = 6;

function shapeSociety(s) {
  return {
    ...s,
    amenities: parseJson(s.amenities, []),
    gallery: parseJson(s.gallery, []),
    details: parseJson(s.details, null),
  };
}

// GET /api/societies
exports.listSocieties = async (req, res) => {
  const { city, minPrice, maxPrice, bhk, q, page = 1, sort = 'name' } = req.validQuery;
  const where = [];
  const params = [];
  if (city) {
    where.push('s.city = ?');
    params.push(city);
  }
  if (q) {
    where.push('(s.name LIKE ? OR s.locality LIKE ? OR s.city LIKE ?)');
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  if (bhk || minPrice || maxPrice) {
    const sub = ["f.status = 'Available'"];
    if (bhk) {
      sub.push('f.bhk = ?');
      params.push(bhk);
    }
    if (minPrice) {
      sub.push('f.price_inr >= ?');
      params.push(minPrice);
    }
    if (maxPrice) {
      sub.push('f.price_inr <= ?');
      params.push(maxPrice);
    }
    where.push(`EXISTS (SELECT 1 FROM flats f JOIN floors fl ON fl.id = f.floor_id
      JOIN buildings b ON b.id = fl.building_id WHERE b.society_id = s.id AND ${sub.join(' AND ')})`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const orderSql =
    {
      name: 's.name ASC',
      price_asc: 'from_price IS NULL, from_price ASC',
      price_desc: 'from_price DESC',
      newest: 's.created_at DESC',
    }[sort] || 's.name ASC';

  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM societies s ${whereSql}`, params);
  const offset = (Number(page) - 1) * PAGE_SIZE;
  const rows = await query(
    `SELECT s.id, s.name, s.slug, s.city, s.locality, s.cover_image, s.amenities,
       (SELECT MIN(f.price_inr) FROM flats f JOIN floors fl ON fl.id=f.floor_id JOIN buildings b ON b.id=fl.building_id
          WHERE b.society_id = s.id AND f.status='Available' AND f.unit_type <> 'Shop') AS from_price,
       (SELECT COUNT(*) FROM buildings b WHERE b.society_id = s.id) AS building_count,
       (SELECT COUNT(*) FROM flats f JOIN floors fl ON fl.id=f.floor_id JOIN buildings b ON b.id=fl.building_id
          WHERE b.society_id = s.id) AS flat_count,
       (SELECT COUNT(*) FROM flats f JOIN floors fl ON fl.id=f.floor_id JOIN buildings b ON b.id=fl.building_id
          WHERE b.society_id = s.id AND f.status='Available') AS available_count,
       (SELECT GROUP_CONCAT(DISTINCT f.bhk ORDER BY f.bhk) FROM flats f JOIN floors fl ON fl.id=f.floor_id
          JOIN buildings b ON b.id=fl.building_id WHERE b.society_id = s.id AND f.bhk > 0) AS bhk_options,
       s.developer
     FROM societies s ${whereSql} ORDER BY ${orderSql} LIMIT ${PAGE_SIZE} OFFSET ${offset}`,
    params
  );
  res.json({
    data: rows.map((r) => ({
      ...shapeSociety(r),
      bhk_options: r.bhk_options ? r.bhk_options.split(',').map(Number) : [],
    })),
    page: Number(page),
    pageSize: PAGE_SIZE,
    total,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  });
};

// GET /api/societies/cities
exports.listCities = async (_req, res) => {
  const rows = await query('SELECT DISTINCT city FROM societies ORDER BY city');
  res.json({ data: rows.map((r) => r.city) });
};

// GET /api/societies/:slug
exports.getSociety = async (req, res) => {
  const [s] = await query('SELECT * FROM societies WHERE slug = ?', [req.params.slug]);
  if (!s) throw new AppError(404, 'NOT_FOUND', 'Society not found');
  const buildings = await query(
    `SELECT b.id, b.name, b.slug, b.total_floors, b.floor_height_m,
       COUNT(f.id) AS flat_count,
       SUM(f.status='Available') AS available_count,
       MIN(CASE WHEN f.status='Available' AND f.unit_type <> 'Shop' THEN f.price_inr END) AS from_price,
       (b.model_path IS NOT NULL) AS has_model, b.model_path, b.model_meta, b.footprint_geojson
     FROM buildings b LEFT JOIN floors fl ON fl.building_id=b.id LEFT JOIN flats f ON f.floor_id=fl.id
     WHERE b.society_id = ? GROUP BY b.id ORDER BY b.name`,
    [s.id]
  );
  res.json({
    data: {
      ...shapeSociety(s),
      buildings: buildings.map((b) => ({
        ...b,
        available_count: Number(b.available_count || 0),
        model_meta: parseJson(b.model_meta, null),
        footprint_geojson: parseJson(b.footprint_geojson, null),
      })),
    },
  });
};

async function buildingPayload(where, params) {
  const [b] = await query(
    `SELECT b.*, s.name AS society_name, s.slug AS society_slug, s.city
     FROM buildings b JOIN societies s ON s.id=b.society_id WHERE ${where}`,
    params
  );
  if (!b) throw new AppError(404, 'NOT_FOUND', 'Building not found');
  const floors = await query(
    `SELECT fl.id, fl.level, fl.label, fl.svg_path,
       COUNT(f.id) AS total,
       COALESCE(SUM(f.status='Available'),0) AS available,
       COALESCE(SUM(f.status='Booked'),0) AS booked,
       COALESCE(SUM(f.status='Sold'),0) AS sold
     FROM floors fl LEFT JOIN flats f ON f.floor_id = fl.id
     WHERE fl.building_id = ? GROUP BY fl.id ORDER BY fl.level`,
    [b.id]
  );
  return {
    ...b,
    model_meta: parseJson(b.model_meta, null),
    footprint_geojson: parseJson(b.footprint_geojson, null),
    floors: floors.map((f) => ({
      ...f,
      available: Number(f.available),
      booked: Number(f.booked),
      sold: Number(f.sold),
    })),
  };
}

// GET /api/buildings/:id
exports.getBuilding = async (req, res) => {
  res.json({ data: await buildingPayload('b.id = ?', [req.params.id]) });
};

// GET /api/societies/:slug/buildings/:buildingSlug
exports.getBuildingBySlug = async (req, res) => {
  res.json({
    data: await buildingPayload('s.slug = ? AND b.slug = ?', [
      req.params.slug,
      req.params.buildingSlug,
    ]),
  });
};

// GET /api/floors/:id
exports.getFloor = async (req, res) => {
  const [floor] = await query(
    `SELECT fl.*, b.name AS building_name, b.slug AS building_slug, s.name AS society_name, s.slug AS society_slug
     FROM floors fl JOIN buildings b ON b.id=fl.building_id JOIN societies s ON s.id=b.society_id WHERE fl.id = ?`,
    [req.params.id]
  );
  if (!floor) throw new AppError(404, 'NOT_FOUND', 'Floor not found');
  const flats = await query(
    `SELECT id, flat_number, svg_element_id, unit_type, bhk, carpet_area_sqft, super_area_sqft, facing, price_inr, status
     FROM flats WHERE floor_id = ? ORDER BY flat_number`,
    [floor.id]
  );
  res.json({ data: { floor, svg_path: floor.svg_path || null, flats } });
};

const FLAT_SELECT = `SELECT f.*, fl.level AS floor_level, fl.label AS floor_label, fl.id AS floor_id,
  b.id AS building_id, b.name AS building_name, b.slug AS building_slug,
  s.id AS society_id, s.name AS society_name, s.slug AS society_slug, s.city, s.locality
  FROM flats f JOIN floors fl ON fl.id=f.floor_id JOIN buildings b ON b.id=fl.building_id
  JOIN societies s ON s.id=b.society_id`;

const shapeFlat = (f) => ({ ...f, photos: parseJson(f.photos, []), rooms: parseJson(f.rooms, []) });

// GET /api/flats/:id
exports.getFlat = async (req, res) => {
  const [f] = await query(`${FLAT_SELECT} WHERE f.id = ?`, [req.params.id]);
  if (!f) throw new AppError(404, 'NOT_FOUND', 'Flat not found');
  res.json({ data: shapeFlat(f) });
};

// GET /api/flats?ids=1,2,3
exports.getFlatsByIds = async (req, res) => {
  const ids = req.validQuery.ids;
  if (!ids.length) return res.json({ data: [] });
  const rows = await query(`${FLAT_SELECT} WHERE f.id IN (${ids.map(() => '?').join(',')})`, ids);
  const byId = new Map(rows.map((r) => [r.id, shapeFlat(r)]));
  res.json({ data: ids.map((id) => byId.get(id)).filter(Boolean) });
};

// GET /api/stats
exports.getStats = async (_req, res) => {
  const [row] = await query(
    `SELECT (SELECT COUNT(*) FROM societies) AS societies,
            (SELECT COUNT(*) FROM buildings) AS buildings,
            (SELECT COUNT(*) FROM flats) AS flats,
            (SELECT COUNT(*) FROM flats WHERE status='Available') AS available,
            (SELECT COUNT(DISTINCT city) FROM societies) AS cities`
  );
  const [featured] = await query(
    `SELECT b.id AS building_id, b.slug AS building_slug, s.slug AS society_slug, s.name AS society_name
     FROM buildings b JOIN societies s ON s.id=b.society_id ORDER BY (b.model_path IS NULL), s.id, b.id LIMIT 1`
  );
  res.json({ data: { ...row, featured: featured || null } });
};

// POST /api/enquiries
exports.createEnquiry = async (req, res) => {
  const { flat_id, name, phone, email, preferred_visit_date, message } = req.body;
  if (flat_id) {
    const [flat] = await query('SELECT id, status FROM flats WHERE id = ?', [flat_id]);
    if (!flat) throw new AppError(404, 'NOT_FOUND', 'Flat not found');
    if (flat.status === 'Sold') throw new AppError(409, 'FLAT_SOLD', 'This flat is already sold');
  }
  const result = await query(
    `INSERT INTO enquiries (flat_id, name, phone, email, preferred_visit_date, message) VALUES (?,?,?,?,?,?)`,
    [flat_id || null, name, phone, email, preferred_visit_date || null, message || null]
  );
  res.status(201).json({
    data: {
      id: result.insertId,
      message: 'Enquiry received. Our team will contact you shortly.',
    },
  });
};
