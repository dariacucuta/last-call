// /api/sessions - logging in and out.
// Username-only login: if the username doesn't exist yet, we create it.
// So "sign up" and "log in" are the same action.
const express = require('express');
const crypto = require('crypto');
const { Holder, Session } = require('../models');
const authenticate = require('../middleware/auth');

const router = express.Router();

// POST /api/sessions   body: { "username": "brave-avocado-42" }
router.post('/', async (req, res) => {
  const username = String(req.body?.username ?? '').trim().toLowerCase();

  let holder = await Holder.findOne({ where: { username } });
  const isNewHolder = !holder;
  if (isNewHolder) {
    holder = await Holder.create({ username }); // bad usernames -> validation error -> 400
  }

  // 32 random bytes written as 64 hex characters: impossible to guess
  const token = crypto.randomBytes(32).toString('hex');
  await Session.create({ token, holderId: holder.id });

  res.status(201)
    .location('/api/sessions/current')
    .json({ token, holder, isNewHolder });
});

// DELETE /api/sessions/current   (log out: the token stops working)
router.delete('/current', authenticate, async (req, res) => {
  await req.session.destroy();
  res.status(204).end();
});

module.exports = router;
