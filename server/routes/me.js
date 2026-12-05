// /api/me - the logged-in holder's own profile and settings.
// (authenticate runs before these routes, see app.js, so req.holder is set)
const express = require('express');

const router = express.Router();

// GET /api/me
router.get('/', (req, res) => {
  res.status(200).json(req.holder);
});

// PATCH /api/me   body: { "reminderDaysBefore": 3 }
router.patch('/', async (req, res) => {
  if (req.body?.reminderDaysBefore === undefined) {
    return res.status(400).json({ message: 'Send reminderDaysBefore: it is the only setting you can change.' });
  }
  await req.holder.update({ reminderDaysBefore: req.body.reminderDaysBefore });
  res.status(200).json(req.holder);
});

module.exports = router;
