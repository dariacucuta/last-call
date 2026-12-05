// Shared setup for the API tests.
// Starts the Express app on a random free port with an in-memory database,
// so tests never touch server/database.sqlite.
process.env.DB_STORAGE = ':memory:';

const app = require('../app');
const { sequelize } = require('../models');

async function startTestServer() {
  await sequelize.sync({ force: true });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s)); // port 0 = any free port
  });
  const baseUrl = `http://localhost:${server.address().port}`;

  // Small fetch wrapper: api('POST', '/api/groceries', body, token)
  async function api(method, path, body, token) {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(baseUrl + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    const text = await response.text();
    return {
      status: response.status,
      location: response.headers.get('location'),
      body: text ? JSON.parse(text) : null
    };
  }

  // Logs in and returns the token
  async function login(username) {
    const response = await api('POST', '/api/sessions', { username });
    return response.body.token;
  }

  async function stop() {
    await new Promise((resolve) => server.close(resolve));
    await sequelize.close();
  }

  return { api, login, stop, baseUrl };
}

module.exports = { startTestServer };
