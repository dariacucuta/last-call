// The numbers for the "Rescue Report" screen, computed from the UsageEvent history.
// Like the shopping list, it's a pure function: data in, numbers out.
//
// We count EVENTS (clicks on "Use 1", "Used it all", "Tossed it"), not quantities,
// because adding 200 g of spinach to 2 L of milk would make no sense.
const { addDays, daysBetween } = require('./dates');

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];

/**
 * @param {object}   input
 * @param {object[]} input.usageEvents   the holder's history (groceryName, type, date)
 * @param {string}   input.holderSince   the day the holder was created, 'YYYY-MM-DD'
 * @param {string}   input.today         'YYYY-MM-DD'
 */
function computeStats({ usageEvents, holderSince, today }) {
  const thisMonth = today.slice(0, 7); // '2026-12'
  const used = usageEvents.filter((e) => e.type === 'USED');
  const wasted = usageEvents.filter((e) => e.type === 'WASTED');

  // 1. This month: used in time vs wasted
  const usedThisMonth = used.filter((e) => e.date.startsWith(thisMonth)).length;
  const wastedThisMonth = wasted.filter((e) => e.date.startsWith(thisMonth)).length;
  const total = usedThisMonth + wastedThisMonth;
  const [year, month] = thisMonth.split('-').map(Number);

  // 2. Zero-waste streak: days since the last time something was wasted
  //    (wasted today = 0, yesterday = 1...). Never wasted = days since signing up.
  const lastWaste = wasted.map((e) => e.date).sort().at(-1);
  const streakDays = daysBetween(lastWaste ?? holderSince, today);

  // 3. The most wasted item (by number of times), ties -> the most recent one
  const wasteCounts = new Map(); // lowercase name -> { name, times, lastDate }
  for (const event of wasted) {
    const key = event.groceryName.trim().toLowerCase();
    const entry = wasteCounts.get(key) ?? { name: event.groceryName.trim(), times: 0, lastDate: '' };
    entry.times += 1;
    if (event.date > entry.lastDate) entry.lastDate = event.date;
    wasteCounts.set(key, entry);
  }
  const mostWasted = [...wasteCounts.values()]
    .sort((a, b) => b.times - a.times || b.lastDate.localeCompare(a.lastDate))[0] ?? null;

  // 4. The bar chart: used vs wasted for each of the last 7 days
  const lastSevenDays = [];
  for (let offset = -6; offset <= 0; offset++) {
    const date = addDays(today, offset);
    const [y, m, d] = date.split('-').map(Number);
    lastSevenDays.push({
      date,
      label: offset === 0 ? 'Today' : WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()],
      used: used.filter((e) => e.date === date).length,
      wasted: wasted.filter((e) => e.date === date).length
    });
  }

  return {
    month: {
      name: `${MONTHS[month - 1]} ${year}`,
      used: usedThisMonth,
      wasted: wastedThisMonth,
      // share of items that were used and not wasted (null when there is nothing yet)
      rescueRate: total === 0 ? null : Math.round((usedThisMonth / total) * 100)
    },
    streakDays,
    mostWasted: mostWasted && { name: mostWasted.name, times: mostWasted.times },
    lastSevenDays
  };
}

module.exports = { computeStats };
