// POST /api/cron/daily-check - the daily notification check, called from OUTSIDE.
//
// Why? On Render's free plan the server falls asleep after 15 minutes without
// visitors, so the node-cron timer in index.js can't be trusted there.
// Instead, a free service (cron-job.org) calls this URL every day at 09:00:
// the request wakes the server up and runs the check for every holder.
//
// It is not protected by a login token (no user is calling it), but by a
// shared secret: the request must have the header
//   X-Cron-Secret: <the value of the CRON_SECRET environment variable>
// Without it, anyone who knows the URL could spam everybody with notifications.
const express = require('express');
const crypto = require('crypto');
const { isPushConfigured } = require('../services/push');
const { runDailyCheck } = require('../services/dailyCheck');

const router = express.Router();

// Compares two strings in constant time, so an attacker can't guess the
// secret letter by letter from how long the comparison takes.
function sameSecret(given, expected) {
  const a = crypto.createHash('sha256').update(String(given)).digest();
  const b = crypto.createHash('sha256').update(String(expected)).digest();
  return crypto.timingSafeEqual(a, b);
}

router.post('/daily-check', async (req, res) => {
  const expected = process.env.CRON_SECRET;
  if (!expected) {
    return res.status(503).json({ message: 'CRON_SECRET is not set on the server, so this endpoint is turned off.' });
  }
  const given = req.get('X-Cron-Secret');
  if (!given || !sameSecret(given, expected)) {
    return res.status(401).json({ message: 'Missing or wrong X-Cron-Secret header.' });
  }
  if (!isPushConfigured()) {
    return res.status(503).json({ message: 'Push is not set up on the server (no VAPID keys).' });
  }

  const summaries = await runDailyCheck();
  // Only numbers in the answer: the caller doesn't need anybody's groceries
  res.status(200).json({
    holdersWithNews: summaries.length,
    holdersNotified: summaries.filter((summary) => summary.sent > 0).length,
    notificationsSent: summaries.reduce((total, summary) => total + (summary.sent ?? 0), 0)
  });
});

module.exports = router;
