// Push notification routes:
//   GET  /api/vapid-public-key     the key the browser needs to subscribe (public)
//   POST /api/push-subscriptions   save this browser's subscription
//   POST /api/notifications/test   send a test notification to my browsers
//   POST /api/daily-checks         run the daily check now, for me (demo button)
const express = require('express');
const { PushSubscription } = require('../models');
const authenticate = require('../middleware/auth');
const { isPushConfigured, sendToHolder } = require('../services/push');
const { runDailyCheck } = require('../services/dailyCheck');

const router = express.Router();

// Every route here needs the VAPID keys; without them push can't work at all.
// (503 Service Unavailable: the server is missing its configuration)
function requirePush(req, res, next) {
  if (!isPushConfigured()) {
    return res.status(503).json({ message: 'Push is not set up on the server. Run "npm run vapid" and restart.' });
  }
  next();
}

router.get('/vapid-public-key', requirePush, (req, res) => {
  res.status(200).json({ publicKey: process.env.VAPID_PUBLIC_KEY });
});

// body: the browser's subscription, as subscription.toJSON() gives it:
// { "endpoint": "https://...", "keys": { "p256dh": "...", "auth": "..." } }
router.post('/push-subscriptions', authenticate, requirePush, async (req, res) => {
  const { endpoint, keys } = req.body ?? {};
  if (typeof endpoint !== 'string' || typeof keys?.p256dh !== 'string' || typeof keys?.auth !== 'string') {
    return res.status(400).json({ message: 'Send endpoint and keys { p256dh, auth } from the browser subscription.' });
  }

  // The same browser subscribing again (maybe as another holder): update it
  const existing = await PushSubscription.findOne({ where: { endpoint } });
  if (existing) {
    await existing.update({ holderId: req.holder.id, keys: { p256dh: keys.p256dh, auth: keys.auth } });
    return res.status(200).json(existing);
  }

  const subscription = await PushSubscription.create({
    holderId: req.holder.id,
    endpoint,
    keys: { p256dh: keys.p256dh, auth: keys.auth }
  });
  res.status(201)
    .location(`/api/push-subscriptions/${subscription.id}`)
    .json(subscription);
});

router.post('/notifications/test', authenticate, requirePush, async (req, res) => {
  const count = await PushSubscription.count({ where: { holderId: req.holder.id } });
  if (count === 0) {
    return res.status(400).json({ message: 'No device is subscribed yet. Click "Enable notifications" first.' });
  }
  const result = await sendToHolder(req.holder.id, {
    title: 'Test notification 🧪',
    body: 'Push works! Your fridge will tap you on the shoulder when food is about to expire. 🥑',
    url: '/settings',
    tag: 'test'
  });
  res.status(200).json(result);
});

router.post('/daily-checks', authenticate, requirePush, async (req, res) => {
  const [summary] = await runDailyCheck({ holderId: req.holder.id });
  res.status(200).json(summary ?? { items: 0, sent: 0, note: 'nothing new' });
});

module.exports = router;
