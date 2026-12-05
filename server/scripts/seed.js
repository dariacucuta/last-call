// Fills the database with demo data for the holder "demo".
// Run it from the root folder with: npm run seed
//
// WARNING: it deletes and recreates all tables first (sync({ force: true })).
//
// The groceries and history themselves live in services/sampleData.js,
// because the "🧺 Fill with sample groceries" button adds the same ones.
const { sequelize } = require('../models');
const { createDemoIfEmpty } = require('../services/sampleData');

async function seed() {
  await sequelize.sync({ force: true }); // drop and recreate every table
  await createDemoIfEmpty();             // the database is empty now, so "demo" is created
  console.log('Seeded holder "demo" with sample groceries and usage history.');
  await sequelize.close();
}

seed().catch((error) => {
  console.error('Seeding failed:', error);
  process.exit(1);
});
