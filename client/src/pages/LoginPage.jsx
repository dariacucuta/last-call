// Login screen: type a username or let the app pick one.
// New username -> the server creates it. Existing username -> welcome back.
import { useState } from 'react';
import { api } from '../api';
import { useToast } from '../components/Toast';
import { randomUsername } from '../utils/randomName';

function LoginPage({ onLogin }) {
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const showToast = useToast();

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    try {
      const session = await api.login(username);
      showToast(
        session.isNewHolder ? `Welcome, ${session.holder.username}! Your fridge is ready. 🎉` : `Welcome back, ${session.holder.username}! 👋`,
        'success'
      );
      onLogin(session.token);
    } catch (error) {
      showToast(error.message, 'error');
      setLoading(false);
    }
  }

  return (
    <main className="login">
      <div className="login-card">
        <div className="login-logo" aria-hidden="true">🥑</div>
        <h1>Last Call</h1>
        <p className="login-tagline">The grocery manager that won't let food go to waste.</p>

        <form onSubmit={handleSubmit} className="login-form">
          <label htmlFor="username">Username</label>
          <div className="login-input-row">
            <input
              id="username"
              type="text"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="e.g. demo"
              autoComplete="username"
              autoCapitalize="none"
              required
              minLength={2}
              maxLength={40}
              pattern="[A-Za-z0-9\-]+"
              title="Letters, digits and dashes only"
              aria-describedby="username-help"
            />
            <button type="button" className="button button-ghost" onClick={() => setUsername(randomUsername())}>
              🎲 Pick one for me
            </button>
          </div>
          <p id="username-help" className="hint">
            New name? We'll create your fridge. Used it before? Welcome back.
          </p>
          <button type="submit" className="button button-primary button-big" disabled={loading}>
            {loading ? 'Opening the fridge…' : 'Open my fridge'}
          </button>
        </form>
      </div>
    </main>
  );
}

export default LoginPage;
