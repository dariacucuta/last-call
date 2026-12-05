// Runs the daily notification check right now, by hand.
// Run it from the root folder with: npm run check
// (The server also runs it automatically every day at 09:00.)
const { sequelize } = require('../models');
const { runDailyCheck } = require('../services/dailyCheck');
const { isPushConfigured } = require('../services/push');

async function main() {
  if (!isPushConfigured()) {
    console.log('No VAPID keys in server/.env. Run "npm run vapid" first.');
    return;
  }
  await sequelize.sync();
  const summaries = await runDailyCheck();
  if (summaries.length === 0) {
    console.log('Daily check done: nothing new to notify.');
  }
  for (const summary of summaries) {
    console.log(`@${summary.username}: ${summary.items} item(s), sent to ${summary.sent} device(s)` +
      (summary.note ? ` (${summary.note})` : '') +
      (summary.body ? `\n   "${summary.title}" ${summary.body}` : ''));
  }
}

main()
  .catch((error) => {
    console.error('Daily check failed:', error);
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());
