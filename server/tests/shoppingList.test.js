// Unit tests for the shopping list logic (no database, no server).
// Run with: npm test
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildShoppingList } = require('../services/shoppingList');

const TODAY = '2026-12-05';

// Builds a grocery with sensible defaults; override what the test cares about
function grocery(name, availableQuantity, expirationDate, extra = {}) {
  return { name, unit: 'pcs', category: 'other', historicQuantity: 5, availableQuantity, expirationDate, ...extra };
}

function bought(groceryName, date) {
  return { groceryName, type: 'RESTOCKED', quantity: 1, date };
}

// Runs buildShoppingList with empty defaults
function run(input) {
  return buildShoppingList({
    groceries: [],
    usageEvents: [],
    dismissals: [],
    reminderDaysBefore: 2,
    today: TODAY,
    ...input
  });
}

test('1. expired groceries that still have quantity left are suggested', () => {
  const list = run({ groceries: [grocery('Bread', 1, '2026-12-04')] });
  assert.equal(list.length, 1);
  assert.equal(list[0].name, 'Bread');
  assert.equal(list[0].reason, 'EXPIRED');
  assert.equal(list[0].label, 'Expired');
});

test('2. groceries expiring within reminderDaysBefore are suggested', () => {
  const list = run({
    groceries: [
      grocery('Milk', 1, '2026-12-06'),   // tomorrow -> yes
      grocery('Ham', 1, '2026-12-07'),    // in 2 days -> yes (2 = reminderDaysBefore)
      grocery('Eggs', 6, '2026-12-08')    // in 3 days -> no
    ]
  });
  assert.deepEqual(list.map((item) => item.label), ['Expires tomorrow', 'Expires in 2 days']);
  assert.ok(list.every((item) => item.reason === 'EXPIRES_SOON'));

  // a bigger reminder window includes Eggs too
  const wider = run({ groceries: [grocery('Eggs', 6, '2026-12-08')], reminderDaysBefore: 3 });
  assert.equal(wider[0].name, 'Eggs');
});

test('3. groceries with availableQuantity 0 are suggested as "Ran out"', () => {
  const list = run({ groceries: [grocery('Yogurt', 0, '2026-12-20')] });
  assert.equal(list[0].reason, 'RAN_OUT');
  assert.equal(list[0].label, 'Ran out');
});

test('4. names bought at least 2 times and not at home are predicted', () => {
  const list = run({
    usageEvents: [
      bought('Bananas', '2026-11-17'),
      bought('Bananas', '2026-11-23'),
      bought('Bananas', '2026-11-29'),
      bought('Coffee', '2026-11-20')     // only once -> no prediction
    ]
  });
  assert.equal(list.length, 1);
  assert.equal(list[0].name, 'Bananas');
  assert.equal(list[0].reason, 'PREDICTED');
  assert.equal(list[0].everyDays, 6);
  assert.equal(list[0].label, 'You buy this about every 6 days');
});

test('no prediction while the holder still has some at home', () => {
  const list = run({
    groceries: [grocery('Bananas', 2, '2026-12-20')],
    usageEvents: [bought('Bananas', '2026-11-23'), bought('Bananas', '2026-11-29')]
  });
  assert.equal(list.length, 0);
});

test('duplicates are merged by name ignoring case, keeping the most urgent reason', () => {
  const list = run({
    groceries: [
      grocery('milk', 0, '2026-12-01'),       // ran out
      grocery('Milk', 1, '2026-12-03'),       // expired -> more urgent
      grocery('MILK ', 1, '2026-12-06')       // expires soon
    ],
    usageEvents: [bought('Milk', '2026-11-20'), bought('milk', '2026-11-27')]
  });
  assert.equal(list.length, 1);
  assert.equal(list[0].reason, 'EXPIRED');
});

test('nothing is suggested when a fresh batch of the same name is at home', () => {
  const list = run({
    groceries: [
      grocery('Milk', 0, '2026-12-01'),       // old batch, finished
      grocery('Milk', 2, '2026-12-15')        // new fresh batch
    ]
  });
  assert.equal(list.length, 0);
});

test('the list is sorted by urgency', () => {
  const list = run({
    groceries: [
      grocery('Yogurt', 0, '2026-12-20'),     // ran out
      grocery('Milk', 1, '2026-12-07'),       // in 2 days
      grocery('Ham', 1, '2026-12-05'),        // today
      grocery('Bread', 1, '2026-12-01')       // expired
    ],
    usageEvents: [bought('Bananas', '2026-11-20'), bought('Bananas', '2026-11-27')]
  });
  assert.deepEqual(list.map((item) => item.name), ['Bread', 'Ham', 'Milk', 'Yogurt', 'Bananas']);
  assert.equal(list[1].label, 'Expires today');
});

test('dismissed suggestions are hidden', () => {
  const list = run({
    groceries: [grocery('Yogurt', 0, '2026-12-20'), grocery('Bread', 1, '2026-12-01')],
    dismissals: [{ groceryName: 'yogurt', reason: 'RAN_OUT' }]
  });
  assert.deepEqual(list.map((item) => item.name), ['Bread']);
});

test('a dismissed suggestion comes back when its reason changes', () => {
  const dismissals = [{ groceryName: 'Milk', reason: 'EXPIRES_SOON' }];

  // Today the milk expires tomorrow -> dismissed -> hidden
  const before = run({ groceries: [grocery('Milk', 1, '2026-12-06')], dismissals });
  assert.equal(before.length, 0);

  // Two days later the same milk has expired -> new reason -> shown again
  const after = run({ groceries: [grocery('Milk', 1, '2026-12-06')], dismissals, today: '2026-12-07' });
  assert.equal(after.length, 1);
  assert.equal(after[0].reason, 'EXPIRED');
});

test('an empty fridge with no history gives an empty list', () => {
  assert.deepEqual(run({}), []);
});
