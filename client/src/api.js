// Every call to the REST API goes through this file.
// The rest of the app just calls e.g. api.getGroceries() and gets data back.
//
// What this file takes care of, in ONE place:
//  - adding the "Authorization: Bearer <token>" header
//  - turning the body into JSON and back
//  - 204 No Content: for a GET it means "empty list", so we return []
//  - errors: we throw an Error with the server's friendly message (shown as a toast)
//  - 401: the session is gone, so we tell the app to show the login screen

export const TOKEN_KEY = 'lastcall.token';

async function request(method, path, body) {
  const headers = {};
  const token = JSON.parse(localStorage.getItem(TOKEN_KEY));
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body)
    });
  } catch {
    throw new Error('Cannot reach the server. Is it running?');
  }

  // 204 No Content: nothing to read. For a list (GET) that means "empty list".
  if (response.status === 204) {
    return method === 'GET' ? [] : null;
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401) {
      // App.jsx listens for this event and logs the user out
      window.dispatchEvent(new Event('lastcall:unauthorized'));
    }
    throw new Error(data?.message || `Something went wrong (error ${response.status}).`);
  }
  return data;
}

export const api = {
  // sessions & profile
  login: (username) => request('POST', '/api/sessions', { username }),
  logout: () => request('DELETE', '/api/sessions/current'),
  getMe: () => request('GET', '/api/me'),
  updateMe: (changes) => request('PATCH', '/api/me', changes),

  // groceries
  getGroceries: (status) => request('GET', status ? `/api/groceries?status=${status}` : '/api/groceries'),
  createGrocery: (grocery) => request('POST', '/api/groceries', grocery),
  addSampleGroceries: () => request('POST', '/api/groceries/samples'),
  updateGrocery: (id, changes) => request('PATCH', `/api/groceries/${id}`, changes),
  deleteGrocery: (id) => request('DELETE', `/api/groceries/${id}`),
  addUsage: (id, type, quantity) => request('POST', `/api/groceries/${id}/usages`, { type, quantity }),

  // shopping list
  getShoppingList: () => request('GET', '/api/shopping-list'),
  dismissSuggestion: (groceryName, reason) => request('POST', '/api/shopping-list/dismissals', { groceryName, reason }),
  buyGrocery: (grocery) => request('POST', '/api/shopping-list/purchases', grocery),

  // push notifications
  getVapidPublicKey: () => request('GET', '/api/vapid-public-key'),
  savePushSubscription: (subscription) => request('POST', '/api/push-subscriptions', subscription),
  sendTestNotification: () => request('POST', '/api/notifications/test'),
  runDailyCheck: () => request('POST', '/api/daily-checks'),

  // stats
  getStats: () => request('GET', '/api/stats')
};
