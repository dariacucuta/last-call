// Sends push notifications with the web-push library.
//
// How push works, in short:
//  1. The browser subscribes (Settings -> "Enable notifications") and gives us
//     an endpoint URL at its push service + encryption keys. We save them in
//     the PushSubscription table.
//  2. To notify, we send an encrypted message to that endpoint, signed with
//     our VAPID keys. The push service delivers it to the browser.
//  3. The service worker (client/public/sw.js) receives it and shows it.
const webpush = require('web-push');
const { PushSubscription } = require('../models');

// The function that really sends a push message. It sits in an object so the
// tests can replace it with a fake one and never contact a real push service.
const transport = {
  send: (subscription, payload) => webpush.sendNotification(subscription, payload)
};

// True if the VAPID keys exist in .env (created by: npm run vapid)
function isPushConfigured() {
  return Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

function configure() {
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || 'mailto:admin@example.com',
    process.env.VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY
  );
}

/**
 * Sends one notification to every browser the holder subscribed with.
 * Subscriptions that don't work anymore (404 / 410 from the push service,
 * e.g. the user blocked notifications or cleared the browser) are deleted.
 *
 * @param {string} holderId
 * @param {{ title: string, body: string, url?: string, tag?: string }} message
 * @returns {Promise<{ sent: number, removed: number, failed: number }>}
 */
async function sendToHolder(holderId, message) {
  configure();
  const subscriptions = await PushSubscription.findAll({ where: { holderId } });
  const result = { sent: 0, removed: 0, failed: 0 };

  for (const subscription of subscriptions) {
    try {
      await transport.send(
        { endpoint: subscription.endpoint, keys: subscription.keys },
        JSON.stringify(message)
      );
      result.sent += 1;
    } catch (error) {
      if (error.statusCode === 404 || error.statusCode === 410) {
        await subscription.destroy(); // gone for good: forget it
        result.removed += 1;
      } else {
        console.error('Push failed:', error.statusCode || '', error.body || error.message);
        result.failed += 1;
      }
    }
  }
  return result;
}

module.exports = { isPushConfigured, sendToHolder, transport };
