/** Shared mysql2 connection options (used by the API pool and the seed scripts). */
module.exports = function dbOptions(extra = {}) {
  const host = process.env.DB_HOST || '127.0.0.1';
  const isLocal = ['127.0.0.1', 'localhost', '::1'].includes(host);
  return {
    host,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    // MySQL 8/9 default auth (caching_sha2_password) needs the server RSA key on non-TLS connections.
    // Only allowed for a database on this machine and only when explicitly enabled in .env.
    allowPublicKeyRetrieval: isLocal && process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === 'true',
    // Cloud MySQL (Aiven, TiDB Cloud, Railway …) needs TLS: set DB_SSL=true
    ...(process.env.DB_SSL === 'true' ? { ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: process.env.DB_SSL_INSECURE !== 'true' } } : {}),
    ...extra,
  };
};
