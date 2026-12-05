// The root component: decides between the login screen and the app,
// and maps each URL to a page (react-router).
import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { api, TOKEN_KEY } from './api';
import useLocalStorage from './hooks/useLocalStorage';
import { ToastProvider } from './components/Toast';
import NavBar from './components/NavBar';
import LoginPage from './pages/LoginPage';
import FridgePage from './pages/FridgePage';
import ShoppingListPage from './pages/ShoppingListPage';
import SettingsPage from './pages/SettingsPage';
import EmptyState from './components/EmptyState';

// Shown for the pages that come in the next phases
function ComingSoon() {
  return (
    <main className="page">
      <EmptyState emoji="🚧" title="Coming soon." />
    </main>
  );
}

// Everything a logged-in holder sees
function LoggedInApp({ onLogout }) {
  const [holder, setHolder] = useState(null);

  useEffect(() => {
    api.getMe().then(setHolder).catch(() => {}); // a 401 logs out automatically (see api.js)
  }, []);

  return (
    <>
      <NavBar username={holder?.username} onLogout={onLogout} />
      <Routes>
        <Route path="/" element={<FridgePage />} />
        <Route path="/shopping-list" element={<ShoppingListPage />} />
        <Route path="/report" element={<ComingSoon />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

function App() {
  const [token, setToken] = useLocalStorage(TOKEN_KEY, null);

  // api.js fires this event when the server answers 401 (session gone)
  useEffect(() => {
    const handleUnauthorized = () => setToken(null);
    window.addEventListener('lastcall:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('lastcall:unauthorized', handleUnauthorized);
  }, [setToken]);

  const handleLogout = useCallback(async () => {
    try {
      await api.logout(); // delete the session on the server
    } catch {
      // the server is unreachable or the session was already gone: log out anyway
    }
    setToken(null); // forget the token in the browser
  }, [setToken]);

  return (
    <ToastProvider>
      <BrowserRouter>
        {token ? <LoggedInApp onLogout={handleLogout} /> : <LoginPage onLogin={setToken} />}
      </BrowserRouter>
    </ToastProvider>
  );
}

export default App;
