// /api/shopping-list - what the holder should buy.
// (authenticate runs before these routes, see app.js, so req.holder is set)
// The decision logic itself lives in services/shoppingList.js.
const express = require('express');
const { Grocery, UsageEvent, DismissedSuggestion } = require('../models');
const { buildShoppingList, REASONS } = require('../services/shoppingList');
const { createGrocery } = require('../services/groceries');
const { describeGrocery } = require('../services/freshness');
const { today } = require('../services/dates');

const router = express.Router();

// GET /api/shopping-list
router.get('/', async (req, res) => {
  const holderId = req.holder.id;

  // Load everything the logic needs, then let the service decide
  const groceries = await Grocery.findAll({ where: { holderId }, order: [['createdAt', 'ASC']], raw: true });
  const usageEvents = await UsageEvent.findAll({ where: { holderId, type: 'RESTOCKED' }, raw: true });
  const dismissals = await DismissedSuggestion.findAll({ where: { holderId }, raw: true });

  const list = buildShoppingList({
    groceries,
    usageEvents,
    dismissals,
    reminderDaysBefore: req.holder.reminderDaysBefore,
    today: today()
  });

  if (list.length === 0) return res.status(204).end();
  res.status(200).json(list);
});

// POST /api/shopping-list/dismissals   body: { "groceryName": "Milk", "reason": "EXPIRES_SOON" }
// "✕ Remove suggestion": hide this name for this reason.
router.post('/dismissals', async (req, res) => {
  const { groceryName, reason } = req.body ?? {};
  if (!REASONS.includes(reason)) {
    return res.status(400).json({ message: `reason must be one of: ${REASONS.join(', ')}` });
  }
  const dismissal = await DismissedSuggestion.create({
    holderId: req.holder.id,
    groceryName: typeof groceryName === 'string' ? groceryName.trim() : groceryName,
    reason
  });
  res.status(201)
    .location(`/api/shopping-list/dismissals/${dismissal.id}`)
    .json(dismissal);
});

// POST /api/shopping-list/purchases
// body: { "name": "Milk", "quantity": 2, "unit": "L", "category": "dairy", "expirationDate": "2026-12-12" }
// "✓ Bought it": creates a new grocery and logs RESTOCKED.
router.post('/purchases', async (req, res) => {
  const grocery = await createGrocery(req.holder.id, req.body ?? {});
  res.status(201)
    .location(`/api/groceries/${grocery.id}`)
    .json(describeGrocery(grocery, req.holder.reminderDaysBefore));
});

module.exports = router;
