// End-to-end tests of the REST API: real HTTP requests to the Express app.
// Run with: npm test
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startTestServer } = require('./helpers');
const { today, addDays } = require('../services/dates');

let api, login, stop, baseUrl;

before(async () => {
  ({ api, login, stop, baseUrl } = await startTestServer());
});

after(async () => {
  await stop();
});

const milk = () => ({
  name: 'Milk', historicQuantity: 2, unit: 'L', category: 'dairy', expirationDate: addDays(today(), 5)
});

test('login creates a holder the first time, then reuses it', async () => {
  const first = await api('POST', '/api/sessions', { username: 'Alice' });
  assert.equal(first.status, 201);
  assert.equal(first.location, '/api/sessions/current');
  assert.equal(first.body.holder.username, 'alice');
  assert.equal(first.body.isNewHolder, true);
  assert.equal(first.body.holder.reminderDaysBefore, 2);

  const second = await api('POST', '/api/sessions', { username: 'alice' });
  assert.equal(second.status, 201);
  assert.equal(second.body.isNewHolder, false);
  assert.equal(second.body.holder.id, first.body.holder.id);
  assert.notEqual(second.body.token, first.body.token);
});

test('login rejects empty or invalid usernames with 400', async () => {
  assert.equal((await api('POST', '/api/sessions', { username: '' })).status, 400);
  assert.equal((await api('POST', '/api/sessions', {})).status, 400);
  assert.equal((await api('POST', '/api/sessions', { username: 'no spaces!' })).status, 400);
});

test('private routes need a valid token (401)', async () => {
  assert.equal((await api('GET', '/api/groceries')).status, 401);
  assert.equal((await api('GET', '/api/groceries', undefined, 'not-a-real-token')).status, 401);
  assert.equal((await api('GET', '/api/me')).status, 401);
});

test('GET /api/me and PATCH /api/me', async () => {
  const token = await login('settings-person');
  const me = await api('GET', '/api/me', undefined, token);
  assert.equal(me.status, 200);
  assert.equal(me.body.username, 'settings-person');

  const changed = await api('PATCH', '/api/me', { reminderDaysBefore: 4 }, token);
  assert.equal(changed.status, 200);
  assert.equal(changed.body.reminderDaysBefore, 4);

  assert.equal((await api('PATCH', '/api/me', { reminderDaysBefore: -1 }, token)).status, 400);
  assert.equal((await api('PATCH', '/api/me', {}, token)).status, 400);
});

test('logout makes the token stop working', async () => {
  const token = await login('leaving-soon');
  assert.equal((await api('DELETE', '/api/sessions/current', undefined, token)).status, 204);
  assert.equal((await api('GET', '/api/me', undefined, token)).status, 401);
});

test('empty grocery list returns 204', async () => {
  const token = await login('empty-fridge');
  const response = await api('GET', '/api/groceries', undefined, token);
  assert.equal(response.status, 204);
  assert.equal(response.body, null);
});

test('create, read, update and delete a grocery', async () => {
  const token = await login('crud-person');

  const created = await api('POST', '/api/groceries', milk(), token);
  assert.equal(created.status, 201);
  assert.match(created.body.id, /^[0-9a-f-]{36}$/); // a UUID
  assert.equal(created.location, `/api/groceries/${created.body.id}`);
  assert.equal(created.body.availableQuantity, 2);
  assert.equal(created.body.status, 'fresh');
  assert.equal(created.body.daysLeft, 5);

  const read = await api('GET', created.location, undefined, token);
  assert.equal(read.status, 200);
  assert.equal(read.body.name, 'Milk');

  const list = await api('GET', '/api/groceries', undefined, token);
  assert.equal(list.status, 200);
  assert.equal(list.body.length, 1);

  const updated = await api('PATCH', created.location, { name: 'Oat milk', availableQuantity: 1.5 }, token);
  assert.equal(updated.status, 200);
  assert.equal(updated.body.name, 'Oat milk');
  assert.equal(updated.body.availableQuantity, 1.5);
  assert.equal(updated.body.historicQuantity, 2);

  assert.equal((await api('DELETE', created.location, undefined, token)).status, 204);
  assert.equal((await api('GET', created.location, undefined, token)).status, 404);
  assert.equal((await api('DELETE', created.location, undefined, token)).status, 404);
});

test('validation errors become 400 with a clear message', async () => {
  const token = await login('sloppy-typist');

  const noName = await api('POST', '/api/groceries', { ...milk(), name: '' }, token);
  assert.equal(noName.status, 400);
  assert.match(noName.body.message, /Name cannot be empty/);

  const negative = await api('POST', '/api/groceries', { ...milk(), historicQuantity: -3 }, token);
  assert.equal(negative.status, 400);

  const badUnit = await api('POST', '/api/groceries', { ...milk(), unit: 'bags' }, token);
  assert.equal(badUnit.status, 400);
  assert.match(badUnit.body.message, /unit must be one of/);

  const noDate = await api('POST', '/api/groceries', { ...milk(), expirationDate: undefined }, token);
  assert.equal(noDate.status, 400);
  assert.match(noDate.body.message, /expirationDate is required/);

  const created = await api('POST', '/api/groceries', milk(), token);
  const tooMuch = await api('PATCH', created.location, { availableQuantity: 5 }, token);
  assert.equal(tooMuch.status, 400);
  assert.match(tooMuch.body.message, /cannot be greater than historicQuantity/);

  const historic = await api('PATCH', created.location, { historicQuantity: 10 }, token);
  assert.equal(historic.status, 400);

  const nothing = await api('PATCH', created.location, {}, token);
  assert.equal(nothing.status, 400);
});

test('a holder cannot see or change another holder\'s grocery (404)', async () => {
  const ownerToken = await login('owner');
  const strangerToken = await login('stranger');
  const created = await api('POST', '/api/groceries', milk(), ownerToken);

  assert.equal((await api('GET', created.location, undefined, strangerToken)).status, 404);
  assert.equal((await api('PATCH', created.location, { name: 'Mine now' }, strangerToken)).status, 404);
  assert.equal((await api('DELETE', created.location, undefined, strangerToken)).status, 404);
  assert.equal((await api('POST', `${created.location}/usages`, { type: 'USED' }, strangerToken)).status, 404);
  assert.equal((await api('GET', '/api/groceries', undefined, strangerToken)).status, 204);

  // still there for the owner, unchanged
  const read = await api('GET', created.location, undefined, ownerToken);
  assert.equal(read.body.name, 'Milk');
});

test('usages lower the available quantity', async () => {
  const token = await login('hungry');
  const created = await api('POST', '/api/groceries', { ...milk(), historicQuantity: 3, unit: 'pcs' }, token);

  const used = await api('POST', `${created.location}/usages`, { type: 'USED', quantity: 1 }, token);
  assert.equal(used.status, 201);
  assert.equal(used.body.grocery.availableQuantity, 2);
  assert.equal(used.body.usage.type, 'USED');

  const wasted = await api('POST', `${created.location}/usages`, { type: 'WASTED', quantity: 2 }, token);
  assert.equal(wasted.status, 201);
  assert.equal(wasted.body.grocery.availableQuantity, 0);
  assert.equal(wasted.body.grocery.status, 'finished');

  // nothing left -> 400
  assert.equal((await api('POST', `${created.location}/usages`, { type: 'USED' }, token)).status, 400);
});

test('usages reject bad input', async () => {
  const token = await login('careful');
  const created = await api('POST', '/api/groceries', milk(), token);
  const url = `${created.location}/usages`;
  assert.equal((await api('POST', url, { type: 'EATEN' }, token)).status, 400);
  assert.equal((await api('POST', url, { type: 'USED', quantity: 0 }, token)).status, 400);
  assert.equal((await api('POST', url, { type: 'USED', quantity: 'lots' }, token)).status, 400);
  assert.equal((await api('POST', url, { type: 'USED', quantity: 99 }, token)).status, 400);
});

test('status filter and urgency order', async () => {
  const token = await login('filter-fan');
  const add = (name, days, quantity = 1) => api('POST', '/api/groceries', {
    name, historicQuantity: quantity, expirationDate: addDays(today(), days)
  }, token);

  await add('Fresh one', 10);
  await add('Soon one', 2);
  await add('Today one', 0);
  await add('Expired one', -1);
  const finished = await add('Finished one', 5);
  await api('POST', `${finished.location}/usages`, { type: 'USED', quantity: 1 }, token);

  const all = await api('GET', '/api/groceries', undefined, token);
  assert.deepEqual(all.body.map((g) => g.status), ['expired', 'today', 'soon', 'fresh', 'finished']);

  const expiring = await api('GET', '/api/groceries?status=expiring', undefined, token);
  assert.deepEqual(expiring.body.map((g) => g.name), ['Today one', 'Soon one']);

  const expired = await api('GET', '/api/groceries?status=expired', undefined, token);
  assert.deepEqual(expired.body.map((g) => g.name), ['Expired one']);

  assert.equal((await api('GET', '/api/groceries?status=rotten', undefined, token)).status, 400);
});

test('unknown API routes return 404 and broken JSON returns 400', async () => {
  assert.equal((await api('GET', '/api/nothing-here')).status, 404);

  const response = await fetch(`${baseUrl}/api/sessions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{ "username": '
  });
  assert.equal(response.status, 400);
});

test('shopping list: suggestions, dismissals and purchases', async () => {
  const token = await login('shopper');

  // empty fridge, no history -> 204
  assert.equal((await api('GET', '/api/shopping-list', undefined, token)).status, 204);

  const bread = await api('POST', '/api/groceries', {
    name: 'Bread', historicQuantity: 1, category: 'bakery', expirationDate: addDays(today(), -1)
  }, token);
  await api('POST', '/api/groceries', { name: 'Milk', historicQuantity: 1, unit: 'L', expirationDate: addDays(today(), 1) }, token);

  const list = await api('GET', '/api/shopping-list', undefined, token);
  assert.equal(list.status, 200);
  assert.deepEqual(list.body.map((item) => [item.name, item.label]), [['Bread', 'Expired'], ['Milk', 'Expires tomorrow']]);

  // dismiss Milk
  const dismissed = await api('POST', '/api/shopping-list/dismissals', { groceryName: 'Milk', reason: 'EXPIRES_SOON' }, token);
  assert.equal(dismissed.status, 201);
  assert.ok(dismissed.location.startsWith('/api/shopping-list/dismissals/'));
  const afterDismiss = await api('GET', '/api/shopping-list', undefined, token);
  assert.deepEqual(afterDismiss.body.map((item) => item.name), ['Bread']);

  // bad dismissal input
  assert.equal((await api('POST', '/api/shopping-list/dismissals', { groceryName: 'Milk', reason: 'BORED' }, token)).status, 400);
  assert.equal((await api('POST', '/api/shopping-list/dismissals', { groceryName: '', reason: 'RAN_OUT' }, token)).status, 400);

  // buy fresh bread -> Bread disappears, a new grocery exists
  const purchase = await api('POST', '/api/shopping-list/purchases', {
    name: 'Bread', quantity: 1, unit: 'pcs', category: 'bakery', expirationDate: addDays(today(), 4)
  }, token);
  assert.equal(purchase.status, 201);
  assert.equal(purchase.location, `/api/groceries/${purchase.body.id}`);
  assert.notEqual(purchase.body.id, bread.body.id);
  assert.equal(purchase.body.availableQuantity, 1);
  assert.equal((await api('GET', '/api/shopping-list', undefined, token)).status, 204);

  // bread was bought twice now -> once it runs out it is suggested again
  await api('POST', `${purchase.location}/usages`, { type: 'USED', quantity: 1 }, token);
  await api('DELETE', bread.location, undefined, token);
  const ranOut = await api('GET', '/api/shopping-list', undefined, token);
  assert.deepEqual(ranOut.body.map((item) => [item.name, item.reason]), [['Bread', 'RAN_OUT']]);

  // invalid purchase -> 400
  assert.equal((await api('POST', '/api/shopping-list/purchases', { name: 'X' }, token)).status, 400);
});

test('shopping list is private to each holder', async () => {
  const a = await login('list-owner');
  const b = await login('list-stranger');
  await api('POST', '/api/groceries', { name: 'Caviar', historicQuantity: 1, expirationDate: addDays(today(), -2) }, a);
  assert.equal((await api('GET', '/api/shopping-list', undefined, a)).body[0].name, 'Caviar');
  assert.equal((await api('GET', '/api/shopping-list', undefined, b)).status, 204);
});

test('GET /api/stats counts this holder\'s usage only', async () => {
  const token = await login('stats-fan');
  const created = await api('POST', '/api/groceries', { name: 'Kale', historicQuantity: 3, expirationDate: addDays(today(), 3) }, token);
  await api('POST', `${created.location}/usages`, { type: 'USED', quantity: 1 }, token);
  await api('POST', `${created.location}/usages`, { type: 'WASTED', quantity: 1 }, token);

  const stats = await api('GET', '/api/stats', undefined, token);
  assert.equal(stats.status, 200);
  assert.equal(stats.body.month.used, 1);
  assert.equal(stats.body.month.wasted, 1);
  assert.equal(stats.body.streakDays, 0);
  assert.deepEqual(stats.body.mostWasted, { name: 'Kale', times: 1 });

  const other = await api('GET', '/api/stats', undefined, await login('stats-stranger'));
  assert.equal(other.body.month.used, 0);
  assert.equal(other.body.mostWasted, null);
  assert.equal((await api('GET', '/api/stats')).status, 401);
});

test('POST /api/groceries/samples fills an empty fridge with every state + history', async () => {
  const token = await login('new-to-the-app');
  assert.equal((await api('GET', '/api/groceries', undefined, token)).status, 204);

  const samples = await api('POST', '/api/groceries/samples', undefined, token);
  assert.equal(samples.status, 201);
  assert.equal(samples.location, '/api/groceries');
  assert.equal(samples.body.groceries.length, 8);
  assert.ok(samples.body.usageEvents > 8);

  // every freshness state is there, dates relative to today
  const statuses = new Set(samples.body.groceries.map((grocery) => grocery.status));
  for (const status of ['fresh', 'soon', 'today', 'expired', 'finished']) {
    assert.ok(statuses.has(status), `missing a "${status}" sample`);
  }
  const milk = samples.body.groceries.find((grocery) => grocery.name === 'Milk');
  assert.equal(milk.expirationDate, addDays(today(), 1));

  // the shopping list has suggestions right away, including predictions from the history
  const list = await api('GET', '/api/shopping-list', undefined, token);
  assert.equal(list.status, 200);
  const reasons = new Set(list.body.map((item) => item.reason));
  for (const reason of ['EXPIRED', 'EXPIRES_SOON', 'RAN_OUT', 'PREDICTED']) {
    assert.ok(reasons.has(reason), `no ${reason} suggestion`);
  }

  // and the Rescue Report has numbers
  const stats = await api('GET', '/api/stats', undefined, token);
  assert.ok(stats.body.lastSevenDays.some((day) => day.used > 0));
  assert.deepEqual(stats.body.mostWasted, { name: 'Lettuce', times: 2 });
});

test('POST /api/groceries/samples only adds, never deletes, and is private', async () => {
  const token = await login('sample-adder');
  await api('POST', '/api/groceries', milk(), token);
  const samples = await api('POST', '/api/groceries/samples', undefined, token);
  assert.equal(samples.status, 201);

  const all = await api('GET', '/api/groceries', undefined, token);
  assert.equal(all.body.length, 9); // my milk + 8 samples

  // another holder's fridge is untouched
  assert.equal((await api('GET', '/api/groceries', undefined, await login('sample-neighbour'))).status, 204);
  assert.equal((await api('POST', '/api/groceries/samples')).status, 401);
});
