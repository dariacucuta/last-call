// Entry point: connect to the database, create missing tables,
// start the HTTP server and schedule the daily notification check.
const cron = require('node-cron');
const app = require('./app');
const { sequelize } = require('./models');
const { runDailyCheck } = require('./services/dailyCheck');
const { isPushConfigured } = require('./services/push');
const { createDemoIfEmpty } = require('./services/sampleData');

// Render tells us which port to use in PORT; on the laptop it's 3000
const PORT = process.env.PORT || 3000;

async function start() {
  await sequelize.authenticate();
  console.log(`Database: ${sequelize.getDialect() === 'postgres' ? 'PostgreSQL (DATABASE_URL)' : 'SQLite (server/database.sqlite)'}`);
  // sync() creates the tables that don't exist yet (it never deletes data)
  await sequelize.sync();

  // A brand new database (e.g. the first start on the internet): create "demo" with sample data
  if (await createDemoIfEmpty()) {
    console.log('Empty database: created the holder "demo" with sample groceries.');
  }

  app.listen(PORT, () => {
    console.log(`Last Call running on http://localhost:${PORT}`);
    console.log(`API docs: http://localhost:${PORT}/api-docs`);
  });

  if (!isPushConfigured()) {
    console.warn('Push notifications are off: no VAPID keys (server/.env locally, environment variables on Render).');
    return;
  }

  // On Render the server sleeps when nobody visits, so a timer inside it is not reliable.
  // There, CRON_SECRET is set and cron-job.org calls POST /api/cron/daily-check instead.
  if (process.env.CRON_SECRET) {
    console.log('Daily check: waiting for the external cron (POST /api/cron/daily-check).');
    return;
  }

  // '0 9 * * *' = minute 0, hour 9, every day of every month = every day at 09:00
  cron.schedule('0 9 * * *', async () => {
    try {
      const summaries = await runDailyCheck();
      console.log(`Daily check: notified ${summaries.filter((s) => s.sent > 0).length} holder(s).`);
    } catch (error) {
      console.error('Daily check failed:', error);
    }
  });
  console.log('Daily check scheduled every day at 09:00.');
}

start().catch((error) => {
  console.error('Could not start the server:', error);
  process.exit(1);
});
