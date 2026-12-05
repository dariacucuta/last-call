// The daily check: once a day (09:00, see index.js) we look at every holder's
// groceries and send ONE grouped push notification about the ones that
// expire soon, expire today, or have expired.
//
// NotificationLog remembers what was already sent, so each grocery is
// announced at most once per stage: SOON -> TODAY -> EXPIRED.
const { Holder, Grocery, NotificationLog, PushSubscription } = require('../models');
const { sendToHolder } = require('./push');
const { emojiFor } = require('./emoji');
const { today, daysBetween } = require('./dates');

const STAGE_ORDER = { EXPIRED: 0, TODAY: 1, SOON: 2 };
const MAX_ITEMS_IN_TEXT = 3; // notifications are small: name 3 items, count the rest

// Which stage is this grocery in? (null = no need to warn)
function stageFor(daysLeft, reminderDaysBefore) {
  if (daysLeft < 0) return 'EXPIRED';
  if (daysLeft === 0) return 'TODAY';
  if (daysLeft <= reminderDaysBefore) return 'SOON';
  return null;
}

// One sentence per grocery, with a bit of personality
function describeItem({ name, category, daysLeft, stage }) {
  const emoji = emojiFor(name, category);
  if (stage === 'SOON') return `${emoji} ${name} has ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left.`;
  if (stage === 'TODAY') return `${emoji} ${name} expires today, eat it tonight!`;
  const ago = daysLeft === -1 ? 'yesterday' : `${-daysLeft} days ago`;
  return `${emoji} ${name} expired ${ago}, check it before eating!`;
}

/**
 * Builds the grouped notification for a list of items (pure function, easy to test).
 * @param {{ name, category, daysLeft, stage }[]} items
 * @returns {{ title, body, url, tag }}
 */
function buildNotification(items) {
  const sorted = [...items].sort((a, b) => STAGE_ORDER[a.stage] - STAGE_ORDER[b.stage] || a.daysLeft - b.daysLeft);
  const sentences = sorted.slice(0, MAX_ITEMS_IN_TEXT).map(describeItem);
  const others = sorted.length - MAX_ITEMS_IN_TEXT;
  if (others > 0) sentences.push(`…and ${others} more waiting for you.`);

  return {
    title: sorted.length === 1 ? 'Last call for 1 item! 🥑' : `Last call for ${sorted.length} items! 🥑`,
    body: sentences.join(' '),
    url: '/shopping-list', // clicking the notification opens the shopping list
    tag: 'daily-check'     // a newer daily notification replaces the older one
  };
}

/**
 * Runs the check for every holder (or only one, when holderId is given).
 * @returns {Promise<object[]>} one summary per holder that had something to say
 */
async function runDailyCheck({ holderId } = {}) {
  const todayDate = today();
  const holders = await Holder.findAll(holderId ? { where: { id: holderId } } : {});
  const summaries = [];

  for (const holder of holders) {
    const groceries = await Grocery.findAll({ where: { holderId: holder.id } });

    // 1. Groceries that still have some left and need a warning
    const candidates = [];
    for (const grocery of groceries) {
      if (grocery.availableQuantity <= 0) continue;
      const daysLeft = daysBetween(todayDate, grocery.expirationDate);
      const stage = stageFor(daysLeft, holder.reminderDaysBefore);
      if (stage) candidates.push({ grocery, name: grocery.name, category: grocery.category, daysLeft, stage });
    }

    // 2. Skip the ones already notified at this stage
    const logs = await NotificationLog.findAll({ where: { holderId: holder.id } });
    const alreadySent = new Set(logs.map((log) => `${log.groceryId}|${log.stage}`));
    const items = candidates.filter((item) => !alreadySent.has(`${item.grocery.id}|${item.stage}`));

    if (items.length === 0) {
      if (holderId) summaries.push({ username: holder.username, items: 0, sent: 0, note: 'nothing new' });
      continue;
    }

    // 3. No browser subscribed? Don't log anything, so they get it once they subscribe.
    const subscriptionCount = await PushSubscription.count({ where: { holderId: holder.id } });
    if (subscriptionCount === 0) {
      summaries.push({ username: holder.username, items: items.length, sent: 0, note: 'no subscription' });
      continue;
    }

    // 4. Send one grouped notification, then remember what we sent
    const message = buildNotification(items);
    const result = await sendToHolder(holder.id, message);
    if (result.sent > 0) {
      await NotificationLog.bulkCreate(items.map((item) => ({
        holderId: holder.id,
        groceryId: item.grocery.id,
        stage: item.stage
      })));
    }
    summaries.push({ username: holder.username, items: items.length, ...result, title: message.title, body: message.body });
  }

  return summaries;
}

module.exports = { runDailyCheck, buildNotification, stageFor };
