// Unit tests for the Rescue Report numbers.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { computeStats } = require('../services/stats');

const TODAY = '2026-12-05';
const event = (groceryName, type, date) => ({ groceryName, type, quantity: 1, date });

test('counts used vs wasted this month only', () => {
  const stats = computeStats({
    holderSince: '2026-10-01',
    today: TODAY,
    usageEvents: [
      event('Milk', 'USED', '2026-12-01'),
      event('Eggs', 'USED', '2026-12-04'),
      event('Ham', 'USED', '2026-12-05'),
      event('Bread', 'WASTED', '2026-12-02'),
      event('Old cheese', 'WASTED', '2026-11-30'), // last month: not counted
      event('Milk', 'RESTOCKED', '2026-12-03')     // purchases are not "used"
    ]
  });
  assert.equal(stats.month.name, 'December 2026');
  assert.equal(stats.month.used, 3);
  assert.equal(stats.month.wasted, 1);
  assert.equal(stats.month.rescueRate, 75);
});

test('streak = days since the last waste', () => {
  const stats = computeStats({
    holderSince: '2026-10-01',
    today: TODAY,
    usageEvents: [event('Bread', 'WASTED', '2026-11-20'), event('Lettuce', 'WASTED', '2026-12-02')]
  });
  assert.equal(stats.streakDays, 3);

  const wastedToday = computeStats({ holderSince: '2026-10-01', today: TODAY, usageEvents: [event('Bread', 'WASTED', TODAY)] });
  assert.equal(wastedToday.streakDays, 0);
});

test('never wasted: the streak counts from sign-up', () => {
  const stats = computeStats({ holderSince: '2026-11-25', today: TODAY, usageEvents: [] });
  assert.equal(stats.streakDays, 10);
  assert.equal(stats.mostWasted, null);
  assert.equal(stats.month.rescueRate, null);
});

test('most wasted item, merged ignoring case', () => {
  const stats = computeStats({
    holderSince: '2026-10-01',
    today: TODAY,
    usageEvents: [
      event('Lettuce', 'WASTED', '2026-11-10'),
      event('lettuce', 'WASTED', '2026-11-20'),
      event('Bread', 'WASTED', '2026-12-01')
    ]
  });
  assert.deepEqual(stats.mostWasted, { name: 'Lettuce', times: 2 });
});

test('last seven days for the bar chart, oldest first, ending today', () => {
  const stats = computeStats({
    holderSince: '2026-10-01',
    today: TODAY,
    usageEvents: [event('Milk', 'USED', '2026-12-05'), event('Eggs', 'USED', '2026-12-05'), event('Bread', 'WASTED', '2026-11-29')]
  });
  assert.equal(stats.lastSevenDays.length, 7);
  assert.equal(stats.lastSevenDays[0].date, '2026-11-29');
  assert.equal(stats.lastSevenDays[0].label, 'Sun');
  assert.equal(stats.lastSevenDays[0].wasted, 1);
  assert.deepEqual(stats.lastSevenDays[6], { date: TODAY, label: 'Today', used: 2, wasted: 0 });
});
