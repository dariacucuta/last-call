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
const cronRouter = require('./routes/cron');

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

// Called by cron-job.org every day at 09:00 (protected by the X-Cron-Secret header)
app.use('/api/cron', cronRouter);

// Unknown /api/... URL -> 404
app.use('/api', notFound);

// The React app, built by "npm run build" into client/dist.
// On the internet (Render) there is only ONE server, so Express sends the
// web page too: everything is on one link and the browser needs no CORS.
// On the laptop, during "npm run dev", Vite serves the page instead (port 5173).
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(path.join(clientDist, 'index.html'))) {
  app.use(express.static(clientDist)); // index.html, JS, CSS, icons, sw.js, manifest
  // Any other URL (/shopping-list, /report...) is a page of the SPA:
  // send index.html and let react-router show the right screen.
  app.get('/{*page}', (req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// The error handler (must be last)
app.use(errorHandler);

module.exports = app;
