// Shown inside the empty fridge, to help a new user start in one click:
//   - "🧺 Fill with sample groceries": ~8 groceries in every state + history
//   - "Quick add": common groceries with a usual quantity and expiration date
import { useState } from 'react';
import { QUICK_ADD, emojiFor } from '../utils/groceries';

function FridgeStarter({ onFillSamples, onQuickAdd }) {
  const [busy, setBusy] = useState(null); // what is being added right now ('samples' or a name)

  // Runs one action and blocks the other buttons until it finishes (no double clicks)
  async function run(key, action) {
    setBusy(key);
    try {
      await action();
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="fridge-starter">
      <button
        type="button"
        className="button button-primary"
        disabled={busy !== null}
        onClick={() => run('samples', onFillSamples)}
      >
        {busy === 'samples' ? 'Filling…' : '🧺 Fill with sample groceries'}
      </button>
      <p className="hint">See every feature right away: some fresh, some expiring, one expired, one finished.</p>

      <p className="quick-add-title">Or quick add what you have:</p>
      <div className="quick-add">
        {QUICK_ADD.map((item) => (
          <button
            key={item.name}
            type="button"
            className="button button-small"
            disabled={busy !== null}
            onClick={() => run(item.name, () => onQuickAdd(item))}
            aria-label={`Quick add ${item.name}`}
          >
            <span aria-hidden="true">{emojiFor(item.name, item.category)}</span> {item.name}
          </button>
        ))}
      </div>
    </div>
  );
}

export default FridgeStarter;
