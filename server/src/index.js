require('dotenv').config();
const app = require('./app');
const { pool } = require('./config/db');

const PORT = Number(process.env.PORT || 5050);

app.listen(PORT, async () => {
  console.log(`API listening on http://localhost:${PORT}/api`);
  try {
    await pool.query('SELECT 1');
    console.log('MySQL connected');
  } catch (e) {
    console.error(
      'MySQL connection failed:',
      e.message,
      '\n→ Start MySQL (docker compose up -d) and check server/.env'
    );
  }
});
