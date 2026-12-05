// Authentication middleware.
// Every private route goes through this function first. It reads the header
//   Authorization: Bearer <token>
// finds the matching Session in the database and puts the logged-in holder
// on req.holder, so the route handlers know WHO is asking.
const { Session, Holder } = require('../models');

async function authenticate(req, res, next) {
  const header = req.get('Authorization') || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ message: 'You are not logged in (missing token).' });
  }

  // include: Holder -> load the session AND its holder in one query
  const session = await Session.findByPk(token, { include: Holder });
  if (!session) {
    return res.status(401).json({ message: 'Your session has expired. Please log in again.' });
  }

  req.session = session;
  req.holder = session.Holder;
  next(); // continue to the route handler
}

module.exports = authenticate;
