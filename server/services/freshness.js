// Decides how "fresh" a grocery is, based on today's date and the holder's
// reminderDaysBefore setting. The result is NOT stored in the database,
// because it changes every day; we compute it each time we send a grocery.
const { today, daysBetween } = require('./dates');

// Possible statuses, from most to least urgent:
//   expired  - the expiration date has passed
//   today    - expires today
//   soon     - expires within reminderDaysBefore days
//   fresh    - plenty of time left
//   finished - nothing left (availableQuantity is 0), whatever the date
const STATUS_ORDER = ['expired', 'today', 'soon', 'fresh', 'finished'];

function getFreshness(grocery, reminderDaysBefore, todayDate = today()) {
  const daysLeft = daysBetween(todayDate, grocery.expirationDate);
  let status;
  if (grocery.availableQuantity <= 0) status = 'finished';
  else if (daysLeft < 0) status = 'expired';
  else if (daysLeft === 0) status = 'today';
  else if (daysLeft <= reminderDaysBefore) status = 'soon';
  else status = 'fresh';
  return { status, daysLeft };
}

// The JSON we send to the client: the grocery's columns + status + daysLeft
function describeGrocery(grocery, reminderDaysBefore) {
  const data = grocery.toJSON();
  return { ...data, ...getFreshness(data, reminderDaysBefore) };
}

// Sort function: most urgent first. Same status -> earliest date first.
function compareByUrgency(a, b) {
  const byStatus = STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status);
  if (byStatus !== 0) return byStatus;
  return a.expirationDate.localeCompare(b.expirationDate);
}

module.exports = { STATUS_ORDER, getFreshness, describeGrocery, compareByUrgency };
