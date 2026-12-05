// Date helpers for 'YYYY-MM-DD' strings (same idea as server/services/dates.js).

const MS_PER_DAY = 24 * 60 * 60 * 1000;

// A Date object -> 'YYYY-MM-DD' in local time
export function toDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function today() {
  return toDateString(new Date());
}

function toUtc(dateString) {
  const [year, month, day] = dateString.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

export function addDays(dateString, days) {
  return new Date(toUtc(dateString) + days * MS_PER_DAY).toISOString().slice(0, 10);
}

export function daysBetween(from, to) {
  return Math.round((toUtc(to) - toUtc(from)) / MS_PER_DAY);
}

// '2026-12-10' -> '10 Dec'
export function formatShortDate(dateString) {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

// 3 -> 'in 3 days', 1 -> 'tomorrow', 0 -> 'today', -1 -> 'expired yesterday', -4 -> 'expired 4 days ago'
export function describeDaysLeft(daysLeft) {
  if (daysLeft > 1) return `expires in ${daysLeft} days`;
  if (daysLeft === 1) return 'expires tomorrow';
  if (daysLeft === 0) return 'expires today';
  if (daysLeft === -1) return 'expired yesterday';
  return `expired ${-daysLeft} days ago`;
}
