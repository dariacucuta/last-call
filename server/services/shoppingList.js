// =====================================================================
// The smart shopping list: decides WHAT the holder should buy and WHY.
//
// buildShoppingList() is a "pure function": it only looks at the data
// it receives and returns a new list. It doesn't read the database or
// the clock by itself, which makes it easy to test
// (see tests/shoppingList.test.js).
//
// A grocery name is suggested for one of these reasons:
//   1. EXPIRED       - a batch has expired but still has some left
//   2. EXPIRES_SOON  - a batch expires within reminderDaysBefore days
//   3. RAN_OUT       - a batch has availableQuantity 0
//   4. PREDICTED     - the holder bought this name at least 2 times
//                      and has none of it right now
//                      ("You buy this about every 6 days")
//
// Then:
//   - Names are merged ignoring upper/lower case ("milk" = "Milk"),
//     keeping the most urgent reason.
//   - If the holder still has a FRESH batch of that name, nothing is
//     suggested (no need to buy milk if there's fresh milk at home).
//   - Items the holder dismissed ("✕ Remove suggestion") are hidden,
//     but only for the SAME reason: if "expires soon" becomes
//     "expired", the item comes back.
//   - The list is sorted by urgency.
// =====================================================================
const { daysBetween } = require('./dates');

const REASONS = ['EXPIRED', 'EXPIRES_SOON', 'RAN_OUT', 'PREDICTED'];

// Lower number = more urgent (used for merging and sorting)
const URGENCY = { EXPIRED: 0, EXPIRES_SOON: 1, RAN_OUT: 2, PREDICTED: 3 };

// "Milk " and "milk" are the same product
function nameKey(name) {
  return name.trim().toLowerCase();
}

// The badge text shown in the app
function labelFor(item) {
  switch (item.reason) {
    case 'EXPIRED':
      return 'Expired';
    case 'EXPIRES_SOON':
      if (item.daysLeft === 0) return 'Expires today';
      if (item.daysLeft === 1) return 'Expires tomorrow';
      return `Expires in ${item.daysLeft} days`;
    case 'RAN_OUT':
      return 'Ran out';
    case 'PREDICTED':
      return item.everyDays === 1 ? 'You buy this about every day' : `You buy this about every ${item.everyDays} days`;
    default:
      return item.reason;
  }
}

// Is suggestion `a` more urgent than suggestion `b`?
function isMoreUrgent(a, b) {
  if (URGENCY[a.reason] !== URGENCY[b.reason]) return URGENCY[a.reason] < URGENCY[b.reason];
  return (a.daysLeft ?? Infinity) < (b.daysLeft ?? Infinity);
}

/**
 * @param {object}   input
 * @param {object[]} input.groceries          the holder's groceries (name, unit, category, availableQuantity, expirationDate)
 * @param {object[]} input.usageEvents        the holder's usage history (groceryName, type, date)
 * @param {object[]} input.dismissals         the holder's dismissed suggestions (groceryName, reason)
 * @param {number}   input.reminderDaysBefore the holder's setting
 * @param {string}   input.today              today's date, 'YYYY-MM-DD'
 * @returns {object[]} suggestions: { name, unit, category, reason, label, daysLeft?, everyDays? }
 */
function buildShoppingList({ groceries, usageEvents, dismissals, reminderDaysBefore, today }) {
  // The best suggestion found so far for each name: Map<nameKey, suggestion>
  const suggestions = new Map();

  function suggest(item) {
    const key = nameKey(item.name);
    const existing = suggestions.get(key);
    if (!existing || isMoreUrgent(item, existing)) {
      suggestions.set(key, item);
    }
  }

  // Names the holder has a FRESH batch of (still has some, not expiring soon)
  const freshNames = new Set();
  // Names the holder has ANY of right now (availableQuantity > 0)
  const namesInStock = new Set();

  for (const grocery of groceries) {
    const daysLeft = daysBetween(today, grocery.expirationDate);
    if (grocery.availableQuantity > 0) {
      namesInStock.add(nameKey(grocery.name));
      if (daysLeft > reminderDaysBefore) freshNames.add(nameKey(grocery.name));
    }
  }

  // --- Rules 1, 2, 3: look at every grocery batch ---
  for (const grocery of groceries) {
    const daysLeft = daysBetween(today, grocery.expirationDate);
    const base = { name: grocery.name.trim(), unit: grocery.unit, category: grocery.category };

    if (grocery.availableQuantity <= 0) {
      suggest({ ...base, reason: 'RAN_OUT' });                       // rule 3
    } else if (daysLeft < 0) {
      suggest({ ...base, reason: 'EXPIRED', daysLeft });             // rule 1
    } else if (daysLeft <= reminderDaysBefore) {
      suggest({ ...base, reason: 'EXPIRES_SOON', daysLeft });        // rule 2
    }
  }

  // --- Rule 4: predictions from the purchase history ---
  // Group the dates of every purchase (RESTOCKED event) by name
  const purchaseDates = new Map(); // nameKey -> { name, dates: [] }
  for (const event of usageEvents) {
    if (event.type !== 'RESTOCKED') continue;
    const key = nameKey(event.groceryName);
    if (!purchaseDates.has(key)) purchaseDates.set(key, { name: event.groceryName.trim(), dates: [] });
    purchaseDates.get(key).dates.push(event.date);
  }

  for (const [key, { name, dates }] of purchaseDates) {
    if (dates.length < 2 || namesInStock.has(key)) continue;

    // Average number of days between two purchases
    dates.sort();
    const totalDays = daysBetween(dates[0], dates[dates.length - 1]);
    const everyDays = Math.max(1, Math.round(totalDays / (dates.length - 1)));

    // Use the unit and category of the latest batch with this name, if we still have one
    const lastBatch = groceries.filter((g) => nameKey(g.name) === key).at(-1);
    suggest({
      name: lastBatch ? lastBatch.name.trim() : name,
      unit: lastBatch?.unit ?? 'pcs',
      category: lastBatch?.category ?? 'other',
      reason: 'PREDICTED',
      everyDays
    });
  }

  // --- Remove what the holder doesn't need or doesn't want ---
  const dismissed = new Set(dismissals.map((d) => `${nameKey(d.groceryName)}|${d.reason}`));

  return [...suggestions.entries()]
    .filter(([key]) => !freshNames.has(key))                          // a fresh one is at home
    .filter(([key, item]) => !dismissed.has(`${key}|${item.reason}`)) // dismissed for this reason
    .map(([, item]) => ({ ...item, label: labelFor(item) }))
    .sort((a, b) => {
      if (isMoreUrgent(a, b)) return -1;
      if (isMoreUrgent(b, a)) return 1;
      return a.name.localeCompare(b.name);
    });
}

module.exports = { buildShoppingList, REASONS };
