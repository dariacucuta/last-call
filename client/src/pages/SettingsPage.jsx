// Settings: push notifications (enable, test, run the daily check) and
// how many days before expiration the holder wants to be reminded.
import { useEffect, useState } from 'react';
import { api } from '../api';
import { useToast } from '../components/Toast';
import { enablePush, getCurrentSubscription, isPushSupported } from '../utils/push';

// Turns the daily check result into a sentence
function describeCheck(result) {
  if (result.sent > 0) {
    return `Sent! 1 notification about ${result.items} item${result.items === 1 ? '' : 's'}. Check your screen 👀`;
  }
  if (result.note === 'no subscription') return 'Nothing sent: no device is subscribed. Enable notifications first.';
  if (result.failed > 0) return 'The push service refused the message. Try enabling notifications again.';
  return 'Nothing new to tell you. Each item is announced only once per stage (soon → today → expired).';
}

function SettingsPage() {
  const supported = isPushSupported();
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checkResult, setCheckResult] = useState('');
  const [reminderDays, setReminderDays] = useState('');
  const showToast = useToast();

  // On load: is this browser subscribed? what is the reminder setting?
  useEffect(() => {
    getCurrentSubscription().then((subscription) => setSubscribed(Boolean(subscription))).catch(() => {});
    api.getMe().then((holder) => setReminderDays(holder.reminderDaysBefore)).catch(() => {});
  }, []);

  // Runs an async action with the buttons disabled and errors shown as toasts
  async function run(action) {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  const handleEnable = () => run(async () => {
    await enablePush();
    setSubscribed(true);
    showToast('🔔 Notifications are on for this device.', 'success');
  });

  const handleTest = () => run(async () => {
    const result = await api.sendTestNotification();
    showToast(result.sent > 0 ? '🧪 Test notification sent!' : 'The test notification could not be delivered.', result.sent > 0 ? 'success' : 'error');
  });

  const handleDailyCheck = () => run(async () => {
    setCheckResult(describeCheck(await api.runDailyCheck()));
  });

  const handleSaveReminder = (event) => {
    event.preventDefault();
    run(async () => {
      const holder = await api.updateMe({ reminderDaysBefore: Number(reminderDays) });
      setReminderDays(holder.reminderDaysBefore);
      showToast(`Saved: we'll warn you ${holder.reminderDaysBefore} day${holder.reminderDaysBefore === 1 ? '' : 's'} before.`, 'success');
    });
  };

  return (
    <main className="page">
      <h1>Settings</h1>

      <section className="panel" aria-labelledby="notifications-title">
        <h2 id="notifications-title">🔔 Push notifications</h2>
        <p className="page-intro">
          Every morning at 09:00 your fridge checks what is about to expire and sends you one notification.
        </p>

        {!supported ? (
          <p className="notice">
            Push notifications need <strong>localhost</strong> or <strong>https</strong>, in Chrome or Edge.
            Open the app on your laptop at <code>http://localhost:5173</code> to try them.
          </p>
        ) : (
          <>
            <p className="status-line">
              Status: {subscribed ? <strong>✅ On for this device</strong> : <strong>Off</strong>}
            </p>
            <div className="button-row">
              <button type="button" className="button button-primary" onClick={handleEnable} disabled={busy}>
                {busy ? 'Working…' : subscribed ? 'Re-enable notifications' : 'Enable notifications'}
              </button>
              <button type="button" className="button" onClick={handleTest} disabled={busy || !subscribed}>
                🧪 Send test notification
              </button>
              <button type="button" className="button" onClick={handleDailyCheck} disabled={busy}>
                ⏰ Run daily check now
              </button>
            </div>
            {checkResult && <p className="notice" role="status">{checkResult}</p>}
          </>
        )}
      </section>

      <section className="panel" aria-labelledby="reminder-title">
        <h2 id="reminder-title">⏳ Reminders</h2>
        <form className="reminder-form" onSubmit={handleSaveReminder}>
          <label htmlFor="reminder-days">Remind me this many days before food expires</label>
          <div className="reminder-row">
            <input
              id="reminder-days"
              type="number"
              min="0"
              max="30"
              step="1"
              value={reminderDays}
              onChange={(event) => setReminderDays(event.target.value)}
              required
            />
            <span>days before</span>
            <button type="submit" className="button button-primary" disabled={busy}>Save</button>
          </div>
          <span className="hint">This also decides what counts as "expiring soon" in your fridge and shopping list.</span>
        </form>
      </section>
    </main>
  );
}

export default SettingsPage;
