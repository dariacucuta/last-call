// One grocery shown as a fridge magnet / sticky note.
import { MOODS, emojiFor, formatQuantityLeft } from '../utils/groceries';
import { daysBetween, formatShortDate, toDateString } from '../utils/dates';

// The text next to the freshness bar, e.g. "Fresh · expires in 5 days" or "Expired yesterday"
function describeFreshness({ status, daysLeft }) {
  if (status === 'today') return <strong>Expires today!</strong>;
  if (status === 'expired') {
    return <strong>{daysLeft === -1 ? 'Expired yesterday' : `Expired ${-daysLeft} days ago`}</strong>;
  }
  const when = daysLeft === 1 ? 'tomorrow' : `in ${daysLeft} days`;
  return <><strong>{MOODS[status].label}</strong> · expires {when}</>;
}

// How much of the shelf life is left, from 100% (just bought) to 0% (expires today or expired)
function freshnessPercent(grocery) {
  const boughtOn = toDateString(new Date(grocery.createdAt));
  const totalDays = daysBetween(boughtOn, grocery.expirationDate);
  if (grocery.daysLeft <= 0 || totalDays <= 0) return 0;
  return Math.min(100, Math.round((grocery.daysLeft / totalDays) * 100));
}

function GroceryCard({ grocery, onUsage, onEdit, onDelete }) {
  const mood = MOODS[grocery.status];
  const isFinished = grocery.status === 'finished';
  const percent = freshnessPercent(grocery);

  return (
    <article className={`card status-${grocery.status}`}>
      <div className="card-top">
        <span className="card-emoji" aria-hidden="true">{emojiFor(grocery.name, grocery.category)}</span>
        <div className="card-title">
          <h3>{grocery.name}</h3>
          <p className="card-quantity">{isFinished ? 'Finished' : formatQuantityLeft(grocery)}</p>
        </div>
        <span className="card-mood" role="img" aria-label={mood.label} title={mood.label}>{mood.face}</span>
      </div>

      {!isFinished && (
        <>
          {/* Freshness bar: color AND text, never color alone */}
          <div className="freshness">
            <div
              className="freshness-bar"
              role="meter"
              aria-label="Freshness"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
            >
              <div className="freshness-fill" style={{ width: `${Math.max(percent, 4)}%` }} />
            </div>
            <p className="freshness-text">{describeFreshness(grocery)}</p>
          </div>
          <p className="card-date">Best before {formatShortDate(grocery.expirationDate)}</p>
        </>
      )}

      <div className="card-actions">
        {!isFinished && (
          <div className="usage-buttons">
            {/* "Use 1" uses less when less than 1 is left (e.g. 0.5 kg) */}
            <button
              type="button"
              className="button button-small"
              onClick={() => onUsage(grocery, 'USED', Math.min(1, grocery.availableQuantity))}
            >
              Use 1
            </button>
            <button
              type="button"
              className="button button-small"
              onClick={() => onUsage(grocery, 'USED', grocery.availableQuantity)}
            >
              Used it all
            </button>
            <button
              type="button"
              className="button button-small button-warning"
              onClick={() => onUsage(grocery, 'WASTED', grocery.availableQuantity)}
            >
              Tossed it
            </button>
          </div>
        )}
        <div className="manage-buttons">
          <button type="button" className="text-button" onClick={() => onEdit(grocery)} aria-label={`Edit ${grocery.name}`}>
            ✏️ Edit
          </button>
          <button type="button" className="text-button" onClick={() => onDelete(grocery)} aria-label={`Delete ${grocery.name}`}>
            🗑️ Delete
          </button>
        </div>
      </div>
    </article>
  );
}

export default GroceryCard;
