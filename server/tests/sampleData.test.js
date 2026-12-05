// Tests for the first start on an empty database (e.g. the first deploy on Render).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

process.env.DB_STORAGE = ':memory:';
const { sequelize, Holder, Grocery, UsageEvent } = require('../models');
const { createDemoIfEmpty, SAMPLE_GROCERIES } = require('../services/sampleData');

before(() => sequelize.sync({ force: true }));
after(() => sequelize.close());

test('an empty database gets the holder "demo" with the sample data, only once', async () => {
  assert.equal(await createDemoIfEmpty(), true);
  const demo = await Holder.findOne({ where: { username: 'demo' } });
  assert.ok(demo);
  assert.equal(await Grocery.count({ where: { holderId: demo.id } }), SAMPLE_GROCERIES.length);
  assert.ok(await UsageEvent.count({ where: { holderId: demo.id } }) > SAMPLE_GROCERIES.length);

  // the next start finds a holder, so nothing is added twice
  assert.equal(await createDemoIfEmpty(), false);
  assert.equal(await Holder.count(), 1);
  assert.equal(await Grocery.count(), SAMPLE_GROCERIES.length);
});
