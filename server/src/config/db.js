const mysql = require('mysql2/promise');
require('dotenv').config();

const dbOptions = require('./dbOptions');

const pool = mysql.createPool({
  ...dbOptions(),
  database: process.env.DB_NAME || 'floor_explorer',
  waitForConnections: true,
  connectionLimit: 10,
  decimalNumbers: true,
});

/** Parameterised query helper — returns rows only. */
async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

module.exports = { pool, query };
