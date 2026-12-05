// Small helpers for working with dates written as 'YYYY-MM-DD' strings
// (the format Sequelize uses for DATEONLY columns).
//
// We do the math in UTC so that daylight-saving changes never make
// a day 23 or 25 hours long and break "days between" calculations.

const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Today's date on this computer (local time), as 'YYYY-MM-DD'.
function today() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Turns 'YYYY-MM-DD' into a number of milliseconds (midnight UTC).
function toUtc(dateString) {
  const [year, month, day] = dateString.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

// addDays('2026-12-05', 3) -> '2026-12-08'. Negative numbers go back in time.
function addDays(dateString, days) {
  const date = new Date(toUtc(dateString) + days * MS_PER_DAY);
  return date.toISOString().slice(0, 10);
}

// daysBetween('2026-12-05', '2026-12-08') -> 3 (negative if `to` is earlier).
function daysBetween(from, to) {
  return Math.round((toUtc(to) - toUtc(from)) / MS_PER_DAY);
}

module.exports = { today, addDays, daysBetween };
