// Screen 3, the "Rescue Report": small, fun stats about food saved vs wasted.
// The numbers come from GET /api/stats (server/services/stats.js).
import { useEffect, useState } from 'react';
import { api } from '../api';
import { useToast } from '../components/Toast';
import EmptyState from '../components/EmptyState';
import { emojiFor } from '../utils/groceries';

// A friendly sentence for the streak
function streakMessage(days) {
  if (days === 0) return 'Something got tossed today. Tomorrow is a fresh start! 🌱';
  if (days === 1) return '1 day without wasting food. Keep going!';
  if (days < 7) return `${days} days without wasting food. Nice!`;
  return `${days} days without wasting food. You're a fridge hero! 🦸`;
}

// The bar chart: for each of the last 7 days, a green bar (used) and a purple bar (wasted).
// The bar heights are percentages of the busiest day, set with inline CSS.
function WeekChart({ days }) {
  const max = Math.max(1, ...days.map((day) => Math.max(day.used, day.wasted)));
  return (
    <figure className="chart">
      <div className="chart-bars">
        {days.map((day) => (
          <div
            key={day.date}
            className="chart-day"
            role="img"
            aria-label={`${day.label}: ${day.used} used, ${day.wasted} wasted`}
          >
            <div className="chart-pair">
              <div className="chart-bar bar-used" style={{ height: `${(day.used / max) * 100}%` }}>
                {day.used > 0 && <span className="chart-value">{day.used}</span>}
              </div>
              <div className="chart-bar bar-wasted" style={{ height: `${(day.wasted / max) * 100}%` }}>
                {day.wasted > 0 && <span className="chart-value">{day.wasted}</span>}
              </div>
            </div>
            <span className="chart-label">{day.label}</span>
          </div>
        ))}
      </div>
      <figcaption className="chart-legend">
        <span><span className="legend-dot bar-used" aria-hidden="true" /> Used in time</span>
        <span><span className="legend-dot bar-wasted" aria-hidden="true" /> Wasted</span>
      </figcaption>
    </figure>
  );
}

function ReportPage() {
  const [stats, setStats] = useState(null);
  const showToast = useToast();

  useEffect(() => {
    api.getStats().then(setStats).catch((error) => showToast(error.message, 'error'));
  }, [showToast]);

  if (!stats) {
    return <main className="page"><p className="loading">Counting your rescues…</p></main>;
  }

  const { month, streakDays, mostWasted, lastSevenDays } = stats;
  const nothingYet = month.used === 0 && month.wasted === 0 && !mostWasted;

  return (
    <main className="page">
      <h1>Rescue Report</h1>
      <p className="page-intro">How much food you saved, and what ended up in the bin.</p>

      {nothingYet ? (
        <EmptyState emoji="📊" title="No stats yet.">
          Use or toss something in your fridge and your report will start filling up.
        </EmptyState>
      ) : (
        <>
          <section className="stat-grid" aria-label={`This month, ${month.name}`}>
            <div className="stat-tile tile-used">
              <span className="stat-number">{month.used}</span>
              <span className="stat-label">used in time this month</span>
            </div>
            <div className="stat-tile tile-wasted">
              <span className="stat-number">{month.wasted}</span>
              <span className="stat-label">wasted this month</span>
            </div>
            <div className="stat-tile tile-rate">
              <span className="stat-number">{month.rescueRate === null ? '–' : `${month.rescueRate}%`}</span>
              <span className="stat-label">rescue rate ({month.name})</span>
            </div>
          </section>

          <section className="panel streak">
            <span className="streak-flame" aria-hidden="true">🔥</span>
            <div>
              <h2>Zero-waste streak: {streakDays} {streakDays === 1 ? 'day' : 'days'}</h2>
              <p className="page-intro">{streakMessage(streakDays)}</p>
            </div>
          </section>

          {mostWasted && (
            <section className="panel most-wasted">
              <span className="streak-flame" aria-hidden="true">{emojiFor(mostWasted.name, 'other')}</span>
              <div>
                <h2>Most wasted: {mostWasted.name}</h2>
                <p className="page-intro">
                  Tossed {mostWasted.times} {mostWasted.times === 1 ? 'time' : 'times'}. Maybe buy a smaller pack next time?
                </p>
              </div>
            </section>
          )}

          <section className="panel">
            <h2>The last 7 days</h2>
            <WeekChart days={lastSevenDays} />
          </section>
        </>
      )}
    </main>
  );
}

export default ReportPage;
