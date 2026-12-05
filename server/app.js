// Builds the Express application: middleware + routes.
// It is kept separate from index.js (which starts the server)
// so the app can be reused by tests and scripts.
const express = require('express');

const app = express();

// Parse JSON request bodies into req.body
app.use(express.json());

// Simple "is the server alive?" route
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

module.exports = app;
