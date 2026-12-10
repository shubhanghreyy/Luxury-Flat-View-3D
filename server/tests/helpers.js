require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
process.env.NODE_ENV = 'test';
const { pool } = require('../src/config/db');
const { signToken } = require('../src/middleware/auth');

async function dbAvailable() {
  try {
    const [rows] = await pool.query('SELECT COUNT(*) AS n FROM flats');
    return rows[0].n > 0;
  } catch {
    return false;
  }
}
const adminToken = () => signToken({ id: 1, email: 'admin@floorexplorer.dev', role: 'admin' });
module.exports = { pool, dbAvailable, adminToken };
