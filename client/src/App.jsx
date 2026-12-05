// Phase 1 placeholder: only checks that the React app can talk to the API.
// The real screens (login, My Fridge, ...) come in phase 3.
import { useEffect, useState } from 'react';

function App() {
  const [apiStatus, setApiStatus] = useState('checking...');

  useEffect(() => {
    fetch('/api/health')
      .then((response) => response.json())
      .then((data) => setApiStatus(data.status))
      .catch(() => setApiStatus('not reachable'));
  }, []);

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', padding: '2rem' }}>
      <h1>Last Call 🥑</h1>
      <p>Coming soon: a grocery manager that won't let food go to waste.</p>
      <p>API status: <strong>{apiStatus}</strong></p>
    </main>
  );
}

export default App;
