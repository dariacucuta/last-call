// Tests for push subscriptions, the test notification and the daily check.
// We never contact a real push service: transport.send (services/push.js)
// is replaced by a fake function that records what would have been sent.
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const webpush = require('web-push');

// Real (throw-away) VAPID keys so web-push accepts the configuration
const keys = webpush.generateVAPIDKeys();
process.env.VAPID_PUBLIC_KEY = keys.publicKey;
process.env.VAPID_PRIVATE_KEY = keys.privateKey;

const { startTestServer } = require('./helpers');
const { buildNotification, stageFor } = require('../services/dailyCheck');
const { transport } = require('../services/push');
const { today, addDays } = require('../services/dates');

let api, login, stop, baseUrl;
let sent = [];               // what the fake sendNotification received
let failWithStatus = null;   // make the fake push service fail (e.g. 410)

before(async () => {
  ({ api, login, stop, baseUrl } = await startTestServer());
  transport.send = async (subscription, payload) => {
    if (failWithStatus) {
      const error = new Error('push service error');
      error.statusCode = failWithStatus;
      throw error;
    }
    sent.push({ endpoint: subscription.endpoint, message: JSON.parse(payload) });
  };
});

after(async () => {
  await stop();
});

beforeEach(() => {
  sent = [];
  failWithStatus = null;
});

const subscription = (n) => ({
  endpoint: `https://push.example.com/send/device-${n}`,
  keys: { p256dh: 'BPublicKeyOfTheBrowser', auth: 'secret-auth' }
});

test('stageFor picks the right stage', () => {
  assert.equal(stageFor(-2, 2), 'EXPIRED');
  assert.equal(stageFor(0, 2), 'TODAY');
  assert.equal(stageFor(2, 2), 'SOON');
  assert.equal(stageFor(3, 2), null);
});

test('buildNotification groups items, most urgent first, with personality', () => {
  const message = buildNotification([
    { name: 'Milk', category: 'dairy', daysLeft: 1, stage: 'SOON' },
    { name: 'Bread', category: 'bakery', daysLeft: -1, stage: 'EXPIRED' }
  ]);
  assert.equal(message.title, 'Last call for 2 items! 🥑');
  assert.equal(message.body, '🍞 Bread expired yesterday, check it before eating! 🥛 Milk has 1 day left.');
  assert.equal(message.url, '/shopping-list');

  const many = buildNotification([1, 2, 3, 4, 5].map((n) => ({ name: `Thing ${n}`, category: 'other', daysLeft: 1, stage: 'SOON' })));
  assert.match(many.body, /…and 2 more/);
});

test('the public key is available without logging in', async () => {
  const response = await api('GET', '/api/vapid-public-key');
  assert.equal(response.status, 200);
  assert.equal(response.body.publicKey, keys.publicKey);
});

test('saving a subscription: 401 without token, 400 when invalid, 201 then 200 when repeated', async () => {
  assert.equal((await api('POST', '/api/push-subscriptions', subscription(1))).status, 401);

  const token = await login('subscriber');
  assert.equal((await api('POST', '/api/push-subscriptions', { endpoint: 'x' }, token)).status, 400);

  const created = await api('POST', '/api/push-subscriptions', subscription(1), token);
  assert.equal(created.status, 201);
  assert.ok(created.location.startsWith('/api/push-subscriptions/'));

  const again = await api('POST', '/api/push-subscriptions', subscription(1), token);
  assert.equal(again.status, 200);
  assert.equal(again.body.id, created.body.id);
});

test('test notification goes to every device of the holder only', async () => {
  const token = await login('two-devices');
  assert.equal((await api('POST', '/api/notifications/test', undefined, token)).status, 400); // nothing subscribed

  await api('POST', '/api/push-subscriptions', subscription(2), token);
  await api('POST', '/api/push-subscriptions', subscription(3), token);
  const response = await api('POST', '/api/notifications/test', undefined, token);
  assert.equal(response.status, 200);
  assert.equal(response.body.sent, 2);
  assert.deepEqual(sent.map((s) => s.endpoint).sort(), [subscription(2).endpoint, subscription(3).endpoint]);
});

test('daily check: one grouped notification, never the same item twice at the same stage', async () => {
  const token = await login('forgetful');
  const add = (name, days) => api('POST', '/api/groceries', { name, historicQuantity: 1, expirationDate: addDays(today(), days) }, token);
  await add('Milk', 1);       // SOON
  await add('Bread', -1);     // EXPIRED
  await add('Rice', 100);     // fresh -> not mentioned
  const finished = await add('Ham', 0);
  await api('POST', `${finished.location}/usages`, { type: 'USED', quantity: 1 }, token); // finished -> not mentioned

  // without a subscription: nothing is sent and nothing is logged
  const noDevice = await api('POST', '/api/daily-checks', undefined, token);
  assert.equal(noDevice.body.note, 'no subscription');
  assert.equal(sent.length, 0);

  await api('POST', '/api/push-subscriptions', subscription(4), token);
  const first = await api('POST', '/api/daily-checks', undefined, token);
  assert.equal(first.status, 200);
  assert.equal(first.body.items, 2);
  assert.equal(sent.length, 1);
  assert.match(sent[0].message.body, /Bread expired yesterday/);
  assert.match(sent[0].message.body, /Milk has 1 day left/);
  assert.doesNotMatch(sent[0].message.body, /Rice|Ham/);

  // running again the same day: nothing new
  const second = await api('POST', '/api/daily-checks', undefined, token);
  assert.equal(second.body.items, 0);
  assert.equal(sent.length, 1);
});

test('subscriptions answered with 410 Gone are deleted', async () => {
  const token = await login('old-browser');
  await api('POST', '/api/push-subscriptions', subscription(5), token);

  failWithStatus = 410;
  const response = await api('POST', '/api/notifications/test', undefined, token);
  assert.equal(response.body.sent, 0);
  assert.equal(response.body.removed, 1);

  failWithStatus = null;
  assert.equal((await api('POST', '/api/notifications/test', undefined, token)).status, 400); // gone
});

// POST /api/cron/daily-check, called by cron-job.org with the X-Cron-Secret header
async function callCron(secret) {
  const headers = secret === undefined ? {} : { 'X-Cron-Secret': secret };
  const response = await fetch(`${baseUrl}/api/cron/daily-check`, { method: 'POST', headers });
  return { status: response.status, body: await response.json() };
}

test('cron endpoint is off (503) while CRON_SECRET is not set', async () => {
  delete process.env.CRON_SECRET;
  assert.equal((await callCron('anything')).status, 503);
});

test('cron endpoint needs the right X-Cron-Secret, then checks every holder', async () => {
  process.env.CRON_SECRET = 'test-cron-secret';
  try {
    assert.equal((await callCron()).status, 401);
    assert.equal((await callCron('wrong-secret')).status, 401);
    assert.equal(sent.length, 0);

    const token = await login('cron-person');
    await api('POST', '/api/push-subscriptions', subscription('cron'), token);
    await api('POST', '/api/groceries', { name: 'Fish', historicQuantity: 1, category: 'meat', expirationDate: today() }, token);

    const response = await callCron('test-cron-secret');
    assert.equal(response.status, 200);
    assert.ok(response.body.holdersNotified >= 1);
    assert.ok(response.body.notificationsSent >= 1);
    const mine = sent.find((item) => item.endpoint.endsWith('device-cron'));
    assert.match(mine.message.body, /Fish expires today/);

    // second call the same day: Fish was already announced at this stage
    sent = [];
    await callCron('test-cron-secret');
    assert.equal(sent.filter((item) => item.endpoint.endsWith('device-cron')).length, 0);
  } finally {
    delete process.env.CRON_SECRET;
  }
});
