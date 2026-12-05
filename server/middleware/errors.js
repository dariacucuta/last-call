// Error-handling middleware, registered LAST in app.js.
//
// Express 5 automatically sends errors thrown inside async route handlers
// here, so the routes don't need try/catch blocks everywhere.
const { ValidationError, UniqueConstraintError } = require('sequelize');

// Any /api/... URL that no router handled -> 404
function notFound(req, res) {
  res.status(404).json({ message: `There is no ${req.method} ${req.originalUrl} in this API.` });
}

// Express recognizes an error handler because it has 4 parameters.
// eslint-disable-next-line no-unused-vars
function errorHandler(error, req, res, next) {
  // Duplicate value in a unique column (e.g. two subscriptions with the same endpoint)
  if (error instanceof UniqueConstraintError) {
    return res.status(400).json({ message: 'This value already exists.' });
  }

  // Sequelize model validations failed -> the client sent bad data -> 400
  if (error instanceof ValidationError) {
    const errors = error.errors.map((item) => ({ field: item.path, message: item.message }));
    return res.status(400).json({
      message: errors.map((item) => item.message).join('. '),
      errors
    });
  }

  // The body was not valid JSON (thrown by express.json())
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'The request body is not valid JSON.' });
  }

  // Anything else is a bug on our side -> 500
  console.error(error);
  res.status(500).json({ message: 'Something went wrong on the server.' });
}

module.exports = { notFound, errorHandler };
