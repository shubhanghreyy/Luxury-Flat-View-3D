/** Creates the database (if missing) and applies db/schema.sql. */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const dbOptions = require('../src/config/dbOptions');

(async () => {
  const dbName = process.env.DB_NAME || 'floor_explorer';
  const conn = await mysql.createConnection(dbOptions({ multipleStatements: true }));
  await conn.query(
    `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
  );
  await conn.query(`USE \`${dbName}\``);
  await conn.query(fs.readFileSync(path.join(__dirname, '..', 'db', 'schema.sql'), 'utf8'));
  await conn.end();
  console.log(`✔ Schema applied to database "${dbName}"`);
})().catch((e) => {
  console.error('✖ Could not initialise database:', e.message);
  console.error(
    '  Is MySQL running? Try: docker compose up -d   (or start your local MySQL) and check server/.env'
  );
  process.exit(1);
});
