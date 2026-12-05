// /api/stats - the numbers for the Rescue Report screen.
// (authenticate runs before this route, see app.js, so req.holder is set)
const express = require('express');
const { UsageEvent } = require('../models');
const { computeStats } = require('../services/stats');
const { today } = require('../services/dates');

const router = express.Router();

// GET /api/stats
router.get('/', async (req, res) => {
  const usageEvents = await UsageEvent.findAll({ where: { holderId: req.holder.id }, raw: true });
  const createdAt = new Date(req.holder.createdAt);
  // the holder's sign-up day in local time, 'YYYY-MM-DD'
  const holderSince = [
    createdAt.getFullYear(),
    String(createdAt.getMonth() + 1).padStart(2, '0'),
    String(createdAt.getDate()).padStart(2, '0')
  ].join('-');

  res.status(200).json(computeStats({ usageEvents, holderSince, today: today() }));
});

module.exports = router;
