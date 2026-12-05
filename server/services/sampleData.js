// Sample groceries + usage history, used in three places:
//   POST /api/groceries/samples    the "🧺 Fill with sample groceries" button
//   npm run seed                   (scripts/seed.js) resets the database for "demo"
//   server start                   creates "demo" when the database is empty
//
// All dates are relative to TODAY, so the samples always show every state
// (fresh, expires soon, expires today, expired, finished) no matter which
// day they are added. Nothing is ever deleted: the samples are only ADDED.
const { sequelize, Holder, Grocery, UsageEvent } = require('../models');
const { today, addDays } = require('./dates');

// The groceries that go into the fridge. day: -3 = three days ago, 2 = in two days
const SAMPLE_GROCERIES = [
  // expires tomorrow
  { name: 'Milk', category: 'dairy', unit: 'L', historicQuantity: 2, availableQuantity: 1, expiresIn: 1, boughtDaysAgo: 5 },
  // expires today
  { name: 'Chicken breast', category: 'meat', unit: 'kg', historicQuantity: 1, availableQuantity: 0.5, expiresIn: 0, boughtDaysAgo: 3 },
  // expired yesterday, still some left
  { name: 'Bread', category: 'bakery', unit: 'pcs', historicQuantity: 1, availableQuantity: 1, expiresIn: -1, boughtDaysAgo: 5 },
  // expires in 2 days (inside the default 2-day reminder window)
  { name: 'Tomatoes', category: 'produce', unit: 'pcs', historicQuantity: 5, availableQuantity: 3, expiresIn: 2, boughtDaysAgo: 3 },
  // fresh
  { name: 'Eggs', category: 'other', unit: 'pcs', historicQuantity: 10, availableQuantity: 6, expiresIn: 12, boughtDaysAgo: 4 },
  { name: 'Apples', category: 'produce', unit: 'pcs', historicQuantity: 6, availableQuantity: 4, expiresIn: 5, boughtDaysAgo: 2 },
  { name: 'Rice', category: 'pantry', unit: 'kg', historicQuantity: 2, availableQuantity: 1.5, expiresIn: 160, boughtDaysAgo: 20 },
  // finished (quantity 0)
  { name: 'Yogurt', category: 'dairy', unit: 'pcs', historicQuantity: 4, availableQuantity: 0, expiresIn: 3, boughtDaysAgo: 6 }
];

// History that is NOT in the fridge anymore, plus what happened to the groceries above.
// - Bananas: bought every ~6 days, none at home now -> predicted suggestion
// - Coffee: bought twice, 14 days apart, none at home -> predicted suggestion
// - Lettuce: wasted twice -> "most wasted item" in the Rescue Report
const SAMPLE_EVENTS = [
  { groceryName: 'Bananas', type: 'RESTOCKED', quantity: 6, daysAgo: 19 },
  { groceryName: 'Bananas', type: 'USED', quantity: 6, daysAgo: 14 },
  { groceryName: 'Bananas', type: 'RESTOCKED', quantity: 6, daysAgo: 13 },
  { groceryName: 'Bananas', type: 'USED', quantity: 6, daysAgo: 8 },
  { groceryName: 'Bananas', type: 'RESTOCKED', quantity: 6, daysAgo: 7 },
  { groceryName: 'Bananas', type: 'USED', quantity: 6, daysAgo: 2 },

  { groceryName: 'Coffee', type: 'RESTOCKED', quantity: 1, daysAgo: 30 },
  { groceryName: 'Coffee', type: 'USED', quantity: 1, daysAgo: 17 },
  { groceryName: 'Coffee', type: 'RESTOCKED', quantity: 1, daysAgo: 16 },
  { groceryName: 'Coffee', type: 'USED', quantity: 1, daysAgo: 1 },

  { groceryName: 'Lettuce', type: 'RESTOCKED', quantity: 1, daysAgo: 15 },
  { groceryName: 'Lettuce', type: 'WASTED', quantity: 1, daysAgo: 9 },
  { groceryName: 'Lettuce', type: 'RESTOCKED', quantity: 1, daysAgo: 8 },
  { groceryName: 'Lettuce', type: 'WASTED', quantity: 1, daysAgo: 3 },

  { groceryName: 'Bread', type: 'RESTOCKED', quantity: 1, daysAgo: 12 },
  { groceryName: 'Bread', type: 'WASTED', quantity: 1, daysAgo: 6 },

  { groceryName: 'Milk', type: 'USED', quantity: 1, daysAgo: 0 },
  { groceryName: 'Chicken breast', type: 'USED', quantity: 0.5, daysAgo: 0 },
  { groceryName: 'Tomatoes', type: 'USED', quantity: 2, daysAgo: 1 },
  { groceryName: 'Eggs', type: 'USED', quantity: 4, daysAgo: 2 },
  { groceryName: 'Apples', type: 'USED', quantity: 2, daysAgo: 0 },
  { groceryName: 'Rice', type: 'USED', quantity: 0.5, daysAgo: 10 },
  { groceryName: 'Yogurt', type: 'USED', quantity: 3, daysAgo: 2 },
  { groceryName: 'Yogurt', type: 'WASTED', quantity: 1, daysAgo: 4 }
];

/**
 * Adds the sample groceries and their history for one holder (deletes nothing).
 * Everything is saved in one transaction: all of it, or nothing.
 * @param {string} holderId
 * @returns {Promise<{ groceries: object[], events: number }>} the created groceries
 */
async function addSampleData(holderId) {
  const day = (offset) => addDays(today(), offset);

  return sequelize.transaction(async (transaction) => {
    const groceries = [];
    const events = [];

    for (const { expiresIn, boughtDaysAgo, ...data } of SAMPLE_GROCERIES) {
      groceries.push(await Grocery.create(
        { ...data, expirationDate: day(expiresIn), holderId },
        { transaction }
      ));
      // every grocery that was added counts as a purchase (RESTOCKED)
      events.push({ holderId, groceryName: data.name, type: 'RESTOCKED', quantity: data.historicQuantity, date: day(-boughtDaysAgo) });
    }
    for (const { daysAgo, ...event } of SAMPLE_EVENTS) {
      events.push({ ...event, holderId, date: day(-daysAgo) });
    }
    await UsageEvent.bulkCreate(events, { transaction, validate: true });

    return { groceries, events: events.length };
  });
}

/**
 * When the database has no holders at all (first start on a fresh server),
 * creates the holder "demo" with the sample data, so the app is never empty.
 * @returns {Promise<boolean>} true if "demo" was created
 */
async function createDemoIfEmpty() {
  if (await Holder.count() > 0) return false;
  const demo = await Holder.create({ username: 'demo', reminderDaysBefore: 2 });
  await addSampleData(demo.id);
  return true;
}

module.exports = { addSampleData, createDemoIfEmpty, SAMPLE_GROCERIES, SAMPLE_EVENTS };
