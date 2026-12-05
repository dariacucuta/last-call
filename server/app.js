// Builds the Express application: middleware + routes.
// It is kept separate from index.js (which starts the server)
// so the tests can use the app without starting the cron job.
const fs = require('fs');
const path = require('path');
const express = require('express');
const swaggerUi = require('swagger-ui-express');
const YAML = require('yaml');

const authenticate = require('./middleware/auth');
const { notFound, errorHandler } = require('./middleware/errors');
const sessionsRouter = require('./routes/sessions');
const meRouter = require('./routes/me');
const groceriesRouter = require('./routes/groceries');
const shoppingListRouter = require('./routes/shoppingList');
const pushRouter = require('./routes/push');
const statsRouter = require('./routes/stats');

const app = express();

// Parse JSON request bodies into req.body
app.use(express.json());

// Simple "is the server alive?" route
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

// API documentation: openapi.yaml shown as an interactive page at /api-docs
const openapiDocument = YAML.parse(fs.readFileSync(path.join(__dirname, 'openapi.yaml'), 'utf8'));
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openapiDocument));

// Public routes (logging in doesn't need a token)
app.use('/api/sessions', sessionsRouter);

// Private routes: authenticate runs first and sets req.holder
app.use('/api/me', authenticate, meRouter);
app.use('/api/groceries', authenticate, groceriesRouter);
app.use('/api/shopping-list', authenticate, shoppingListRouter);
app.use('/api/stats', authenticate, statsRouter);

// Push notifications (each route checks the token itself, the public key is public)
app.use('/api', pushRouter);

// Unknown /api/... URL -> 404, then the error handler (must be last)
app.use('/api', notFound);
app.use(errorHandler);

module.exports = app;
