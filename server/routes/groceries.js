// /api/groceries - the holder's groceries (the main resource of the app).
// (authenticate runs before these routes, see app.js, so req.holder is set)
//
// Every query includes holderId: req.holder.id, so a holder can only ever
// see or change THEIR OWN groceries. Someone else's grocery -> 404,
// exactly as if it didn't exist (we don't even admit that it exists).
const express = require('express');
const { sequelize, Grocery, UsageEvent } = require('../models');
const { describeGrocery, compareByUrgency, STATUS_ORDER } = require('../services/freshness');
const { createGrocery, toQuantity } = require('../services/groceries');
const { addSampleData } = require('../services/sampleData');
const { today } = require('../services/dates');

const router = express.Router();

// "expiring" = soon + today (the "Expiring soon" filter chip)
const STATUS_FILTERS = [...STATUS_ORDER, 'expiring'];

// The fields a client may change with PATCH (historicQuantity is NOT one of them)
const EDITABLE_FIELDS = ['name', 'availableQuantity', 'expirationDate', 'unit', 'category'];

// Finds one grocery of the logged-in holder, or null
function findOwnGrocery(req) {
  return Grocery.findOne({ where: { id: req.params.id, holderId: req.holder.id } });
}

function sendNotFound(res) {
  res.status(404).json({ message: 'Grocery not found.' });
}

// GET /api/groceries            -> all, most urgent first
// GET /api/groceries?status=expired   (fresh | soon | today | expired | finished | expiring)
router.get('/', async (req, res) => {
  const { status } = req.query;
  if (status && !STATUS_FILTERS.includes(status)) {
    return res.status(400).json({ message: `status must be one of: ${STATUS_FILTERS.join(', ')}` });
  }

  const groceries = await Grocery.findAll({ where: { holderId: req.holder.id } });

  // The status depends on today's date and on the holder's setting,
  // so we compute it here in JavaScript and filter afterwards.
  let items = groceries.map((grocery) => describeGrocery(grocery, req.holder.reminderDaysBefore));
  if (status === 'expiring') {
    items = items.filter((item) => item.status === 'soon' || item.status === 'today');
  } else if (status) {
    items = items.filter((item) => item.status === status);
  }
  items.sort(compareByUrgency);

  if (items.length === 0) {
    return res.status(204).end(); // course convention: empty list -> 204 No Content
  }
  res.status(200).json(items);
});

// POST /api/groceries
// body: { "name": "Milk", "historicQuantity": 2, "unit": "L", "category": "dairy", "expirationDate": "2026-12-10" }
router.post('/', async (req, res) => {
  const grocery = await createGrocery(req.holder.id, req.body ?? {});
  res.status(201)
    .location(`/api/groceries/${grocery.id}`)
    .json(describeGrocery(grocery, req.holder.reminderDaysBefore));
});

// POST /api/groceries/samples   (no body)
// The "🧺 Fill with sample groceries" button on the empty fridge: adds ~8 sample
// groceries in every state + some history, so Shopping and Report have something
// to show right away. It only ADDS, it never deletes what the holder already has.
router.post('/samples', async (req, res) => {
  const { groceries, events } = await addSampleData(req.holder.id);
  res.status(201)
    .location('/api/groceries')
    .json({
      groceries: groceries.map((grocery) => describeGrocery(grocery, req.holder.reminderDaysBefore)).sort(compareByUrgency),
      usageEvents: events
    });
});

// GET /api/groceries/:id
router.get('/:id', async (req, res) => {
  const grocery = await findOwnGrocery(req);
  if (!grocery) return sendNotFound(res);
  res.status(200).json(describeGrocery(grocery, req.holder.reminderDaysBefore));
});

// PATCH /api/groceries/:id   body: any of name, availableQuantity, expirationDate, unit, category
router.patch('/:id', async (req, res) => {
  const grocery = await findOwnGrocery(req);
  if (!grocery) return sendNotFound(res);

  const body = req.body ?? {};
  if ('historicQuantity' in body) {
    return res.status(400).json({ message: 'historicQuantity is how many you bought, so it cannot change.' });
  }

  // Copy only the allowed fields from the body
  const changes = {};
  for (const field of EDITABLE_FIELDS) {
    if (field in body) changes[field] = body[field];
  }
  if (Object.keys(changes).length === 0) {
    return res.status(400).json({ message: `Send at least one of: ${EDITABLE_FIELDS.join(', ')}` });
  }
  if ('availableQuantity' in changes) changes.availableQuantity = toQuantity(changes.availableQuantity);
  if (typeof changes.name === 'string') changes.name = changes.name.trim();

  await grocery.update(changes); // runs the model validations
  res.status(200).json(describeGrocery(grocery, req.holder.reminderDaysBefore));
});

// DELETE /api/groceries/:id
router.delete('/:id', async (req, res) => {
  const grocery = await findOwnGrocery(req);
  if (!grocery) return sendNotFound(res);
  await grocery.destroy();
  res.status(204).end();
});

// POST /api/groceries/:id/usages   body: { "type": "USED" | "WASTED", "quantity": 1 }
// Lowers availableQuantity and writes the event into the history.
router.post('/:id/usages', async (req, res) => {
  const grocery = await findOwnGrocery(req);
  if (!grocery) return sendNotFound(res);

  const { type, quantity = 1 } = req.body ?? {};
  if (type !== 'USED' && type !== 'WASTED') {
    return res.status(400).json({ message: 'type must be USED or WASTED.' });
  }
  const amount = toQuantity(quantity);
  if (typeof amount !== 'number' || !(amount > 0)) {
    return res.status(400).json({ message: 'quantity must be a number greater than 0.' });
  }
  if (amount > grocery.availableQuantity) {
    return res.status(400).json({
      message: `Only ${grocery.availableQuantity} ${grocery.unit} of ${grocery.name} left.`
    });
  }

  // Both changes succeed together or not at all
  const usage = await sequelize.transaction(async (transaction) => {
    await grocery.update(
      { availableQuantity: toQuantity(grocery.availableQuantity - amount) },
      { transaction }
    );
    return UsageEvent.create({
      holderId: req.holder.id,
      groceryName: grocery.name,
      type,
      quantity: amount,
      date: today()
    }, { transaction });
  });

  // The usage event was created; Location points to the grocery it changed
  res.status(201)
    .location(`/api/groceries/${grocery.id}`)
    .json({ usage, grocery: describeGrocery(grocery, req.holder.reminderDaysBefore) });
});

module.exports = router;
