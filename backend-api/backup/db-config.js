// PostgreSQL connection settings shared by server.js and the backup tools.
// Values come from backend-api/.env (PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE);
// the defaults are the settings the server has always used.
function poolConfig(env = process.env, overrides = {}) {
    return {
        host: env.PGHOST || 'localhost',
        port: parseInt(env.PGPORT || '5432', 10),
        user: env.PGUSER || 'postgres',
        password: env.PGPASSWORD !== undefined ? env.PGPASSWORD : '123456',
        database: env.PGDATABASE || 'facture_db',
        ...overrides
    };
}

module.exports = { poolConfig };
