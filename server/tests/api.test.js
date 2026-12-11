const path = require('path');
const request = require('supertest');
const { pool, dbAvailable, adminToken } = require('./helpers');
const app = require('../src/app');

const DEMO = path.join(__dirname, '..', 'seed', 'demo');
let hasDb = false;
beforeAll(async () => {
  hasDb = await dbAvailable();
  if (!hasDb) console.warn('⚠ MySQL not seeded — DB-backed tests are skipped. Run `npm run seed`.');
});
afterAll(() => pool.end());

describe('admin auth', () => {
  test.each([
    ['get', '/api/admin/flats'],
    ['get', '/api/admin/enquiries'],
    ['post', '/api/admin/societies'],
    ['patch', '/api/admin/flats/1/status'],
    ['post', '/api/admin/floors/1/svg'],
  ])('%s %s returns 401 without a token', async (method, url) => {
    const res = await request(app)[method](url);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  test('rejects a forged token', async () => {
    const res = await request(app)
      .get('/api/admin/flats')
      .set('Authorization', 'Bearer abc.def.ghi');
    expect(res.status).toBe(401);
  });
});

describe('enquiry validation', () => {
  const future = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
  const valid = {
    name: 'Asha Rao',
    phone: '9876543210',
    email: 'asha@example.com',
    preferred_visit_date: future,
  };

  test.each([
    [{ phone: '12345' }, /mobile/],
    [{ phone: '5876543210' }, /mobile/],
    [{ email: 'not-an-email' }, /email/],
    [{ name: 'A' }, /Name/],
    [{ preferred_visit_date: '2020-01-01' }, /future/],
  ])('rejects %o', async (patch, msg) => {
    const res = await request(app)
      .post('/api/enquiries')
      .send({ ...valid, ...patch });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(msg);
  });

  test('accepts valid input incl. +91 prefix', async () => {
    if (!hasDb) return;
    const [[flat]] = await pool.query("SELECT id FROM flats WHERE status='Available' LIMIT 1");
    const res = await request(app)
      .post('/api/enquiries')
      .send({ ...valid, phone: '+91 98765 43210', flat_id: flat.id });
    expect(res.status).toBe(201);
    const [[row]] = await pool.query('SELECT phone FROM enquiries WHERE id = ?', [
      res.body.data.id,
    ]);
    expect(row.phone).toBe('9876543210');
    await pool.query('DELETE FROM enquiries WHERE id = ?', [res.body.data.id]);
  });

  test('refuses enquiries for sold flats', async () => {
    if (!hasDb) return;
    const [[flat]] = await pool.query("SELECT id FROM flats WHERE status='Sold' LIMIT 1");
    const res = await request(app)
      .post('/api/enquiries')
      .send({ ...valid, flat_id: flat.id });
    expect(res.status).toBe(409);
  });
});

describe('SVG upload', () => {
  const auth = () => ({ Authorization: `Bearer ${adminToken()}` });

  test('rejects a .png', async () => {
    const res = await request(app)
      .post('/api/admin/floors/1/svg')
      .set(auth())
      .attach('file', path.join(DEMO, 'photo.png'));
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/Non-SVG/);
  });

  test('rejects a PNG renamed to .svg', async () => {
    if (!hasDb) return;
    const res = await request(app)
      .post('/api/admin/floors/1/svg')
      .set(auth())
      .attach('file', path.join(DEMO, 'photo-renamed.svg'), { contentType: 'image/svg+xml' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_SVG');
  });

  test('reports 5/6 for the demo SVG with a missing id, then restores the floor', async () => {
    if (!hasDb) return;
    const [[floor]] = await pool.query(
      `SELECT fl.id, fl.svg_path FROM floors fl JOIN buildings b ON b.id=fl.building_id JOIN societies s ON s.id=b.society_id
       WHERE s.slug='aurelia-heights' AND b.slug='tower-a' AND fl.level=1`
    );
    const res = await request(app)
      .post(`/api/admin/floors/${floor.id}/svg`)
      .set(auth())
      .attach('file', path.join(DEMO, 'aurelia-tower-a-floor1-missing-id.svg'), {
        contentType: 'image/svg+xml',
      });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ mapped: 5, total: 6, unmappedSvgIds: ['flat-A107'] });
    expect(res.body.data.flatsWithoutShape.map((f) => f.svg_element_id)).toEqual(['flat-A106']);
    const fs = require('fs');
    fs.unlinkSync(path.join(__dirname, '..', res.body.data.svg_path));
    await pool.query('UPDATE floors SET svg_path=? WHERE id=?', [floor.svg_path, floor.id]);
  });
});

describe('public catalogue', () => {
  test('filters societies and returns an empty state', async () => {
    if (!hasDb) return;
    const ok = await request(app).get('/api/societies').query({ city: 'Bengaluru' });
    expect(ok.body.data.map((s) => s.city)).toEqual(['Bengaluru']);
    const none = await request(app).get('/api/societies').query({ city: 'Atlantis' });
    expect(none.body.data).toEqual([]);
    expect(none.body.total).toBe(0);
  });

  test('missing floor returns 404', async () => {
    if (!hasDb) return;
    const res = await request(app).get('/api/floors/999999');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  test('floor without SVG returns svg_path null', async () => {
    if (!hasDb) return;
    const [[floor]] = await pool.query('SELECT id, svg_path FROM floors LIMIT 1');
    await pool.query('UPDATE floors SET svg_path=NULL WHERE id=?', [floor.id]);
    const res = await request(app).get(`/api/floors/${floor.id}`);
    await pool.query('UPDATE floors SET svg_path=? WHERE id=?', [floor.svg_path, floor.id]);
    expect(res.status).toBe(200);
    expect(res.body.data.svg_path).toBeNull();
  });

  test('compare refuses a 4th flat', async () => {
    const res = await request(app).get('/api/flats').query({ ids: '1,2,3,4' });
    expect(res.status).toBe(400);
  });

  test('status change is reflected in the floor payload', async () => {
    if (!hasDb) return;
    const [[flat]] = await pool.query(
      "SELECT id, floor_id, status FROM flats WHERE status='Available' LIMIT 1"
    );
    const res = await request(app)
      .patch(`/api/admin/flats/${flat.id}/status`)
      .set('Authorization', `Bearer ${adminToken()}`)
      .send({ status: 'Sold' });
    expect(res.status).toBe(200);
    const floor = await request(app).get(`/api/floors/${flat.floor_id}`);
    expect(floor.body.data.flats.find((f) => f.id === flat.id).status).toBe('Sold');
    await pool.query('UPDATE flats SET status=? WHERE id=?', [flat.status, flat.id]);
  });
});
