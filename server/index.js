// Entry point: connect to the database, create missing tables, start the HTTP server.
const app = require('./app');
const { sequelize } = require('./models');

const PORT = process.env.PORT || 3000;

async function start() {
  await sequelize.authenticate();
  // sync() creates the tables that don't exist yet (it never deletes data)
  await sequelize.sync();
  app.listen(PORT, () => {
    console.log(`Last Call API running on http://localhost:${PORT}`);
  });
}

start().catch((error) => {
  console.error('Could not start the server:', error);
  process.exit(1);
});
