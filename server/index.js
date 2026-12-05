// Entry point: connect to the database, create missing tables,
// start the HTTP server and schedule the daily notification check.
const cron = require('node-cron');
const app = require('./app');
const { sequelize } = require('./models');
const { runDailyCheck } = require('./services/dailyCheck');
const { isPushConfigured } = require('./services/push');

const PORT = process.env.PORT || 3000;

async function start() {
  await sequelize.authenticate();
  // sync() creates the tables that don't exist yet (it never deletes data)
  await sequelize.sync();

  app.listen(PORT, () => {
    console.log(`Last Call API running on http://localhost:${PORT}`);
    console.log(`API docs: http://localhost:${PORT}/api-docs`);
  });

  if (!isPushConfigured()) {
    console.warn('Push notifications are off: no VAPID keys in server/.env (run "npm run vapid").');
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
