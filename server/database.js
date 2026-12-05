// The single Sequelize instance used by the whole server.
//
// Two possible databases, chosen by an environment variable:
//  - DATABASE_URL is set (on the internet, e.g. Render + Neon):
//      PostgreSQL, over an encrypted (SSL) connection.
//  - DATABASE_URL is not set (on your laptop, and in the tests):
//      SQLite, which keeps the entire database in one file: server/database.sqlite
// The models and routes are exactly the same for both: that's what an ORM is for.
const path = require('path');
const { Sequelize } = require('sequelize');

function createSequelize() {
  if (process.env.DATABASE_URL) {
    // e.g. postgresql://user:password@ep-cool-name-123.eu-central-1.aws.neon.tech/neondb?sslmode=require
    // The SSL settings at the end of Neon's link (?sslmode=...&channel_binding=...) are removed:
    // SSL is configured right below, in ONE place.
    const url = new URL(process.env.DATABASE_URL);
    url.searchParams.delete('sslmode');
    url.searchParams.delete('channel_binding');

    return new Sequelize(url.toString(), {
      dialect: 'postgres',
      // Neon only accepts encrypted connections. The certificate is checked, so nobody can pretend to be Neon.
      // (DATABASE_SSL=false is only for a PostgreSQL running on your own computer, without SSL.)
      dialectOptions: process.env.DATABASE_SSL === 'false' ? {} : { ssl: { require: true, rejectUnauthorized: true } },
      // Neon closes connections that sit idle (and sleeps when nobody uses it),
      // so we don't keep idle connections around for long.
      pool: { max: 5, min: 0, idle: 10000, evict: 10000, acquire: 30000 },
      logging: false
    });
  }

  return new Sequelize({
    dialect: 'sqlite',
    // Tests set DB_STORAGE=':memory:' so they never touch the real database file
    storage: process.env.DB_STORAGE || path.join(__dirname, 'database.sqlite'),
    logging: false // set to console.log to see the SQL that Sequelize generates
  });
}

const sequelize = createSequelize();

module.exports = sequelize;
