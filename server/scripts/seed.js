// Fills the database with demo data for the holder "demo".
// Run it from the root folder with: npm run seed
//
// WARNING: it deletes and recreates all tables first (sync({ force: true })).
//
// All dates are relative to TODAY, so the demo always shows every state
// (fresh, expires tomorrow, expires today, expired, finished) no matter
// which day you run it.
const { sequelize, Holder, Grocery, UsageEvent } = require('../models');
const { today, addDays } = require('../services/dates');

// Shortcut: day(-3) = three days ago, day(2) = in two days
const day = (offset) => addDays(today(), offset);

// The groceries currently in the demo fridge
const groceries = [
  // expires tomorrow
  { name: 'Milk', category: 'dairy', unit: 'L', historicQuantity: 2, availableQuantity: 1, expirationDate: day(1), boughtOn: day(-5) },
  // expires today
  { name: 'Chicken breast', category: 'meat', unit: 'kg', historicQuantity: 1, availableQuantity: 0.5, expirationDate: day(0), boughtOn: day(-3) },
  // expired yesterday, still some left
  { name: 'Bread', category: 'bakery', unit: 'pcs', historicQuantity: 1, availableQuantity: 1, expirationDate: day(-1), boughtOn: day(-5) },
  // expired 3 days ago
  { name: 'Spinach', category: 'produce', unit: 'g', historicQuantity: 250, availableQuantity: 150, expirationDate: day(-3), boughtOn: day(-8) },
  // expires in 2 days (inside the default 2-day reminder window)
  { name: 'Tomatoes', category: 'produce', unit: 'pcs', historicQuantity: 5, availableQuantity: 3, expirationDate: day(2), boughtOn: day(-3) },
  // fresh
  { name: 'Eggs', category: 'other', unit: 'pcs', historicQuantity: 10, availableQuantity: 6, expirationDate: day(12), boughtOn: day(-4) },
  { name: 'Apples', category: 'produce', unit: 'pcs', historicQuantity: 6, availableQuantity: 4, expirationDate: day(5), boughtOn: day(-2) },
  { name: 'Rice', category: 'pantry', unit: 'kg', historicQuantity: 2, availableQuantity: 1.5, expirationDate: day(160), boughtOn: day(-20) },
  { name: 'Frozen peas', category: 'frozen', unit: 'kg', historicQuantity: 1, availableQuantity: 1, expirationDate: day(80), boughtOn: day(-10) },
  // finished (quantity 0)
  { name: 'Cheddar', category: 'dairy', unit: 'pcs', historicQuantity: 1, availableQuantity: 0, expirationDate: day(6), boughtOn: day(-7) },
  { name: 'Yogurt', category: 'dairy', unit: 'pcs', historicQuantity: 4, availableQuantity: 0, expirationDate: day(3), boughtOn: day(-6) }
];

// Past history that is NOT in the fridge anymore.
// - Bananas: bought every ~6 days, none at home now -> predicted suggestion
// - Coffee: bought twice, 14 days apart, none at home -> predicted suggestion
// - Lettuce: wasted twice -> "most wasted item" in the Rescue Report
const pastEvents = [
  { groceryName: 'Bananas', type: 'RESTOCKED', quantity: 6, date: day(-19) },
  { groceryName: 'Bananas', type: 'USED', quantity: 6, date: day(-14) },
  { groceryName: 'Bananas', type: 'RESTOCKED', quantity: 6, date: day(-13) },
  { groceryName: 'Bananas', type: 'USED', quantity: 6, date: day(-8) },
  { groceryName: 'Bananas', type: 'RESTOCKED', quantity: 6, date: day(-7) },
  { groceryName: 'Bananas', type: 'USED', quantity: 6, date: day(-2) },

  { groceryName: 'Coffee', type: 'RESTOCKED', quantity: 1, date: day(-30) },
  { groceryName: 'Coffee', type: 'USED', quantity: 1, date: day(-17) },
  { groceryName: 'Coffee', type: 'RESTOCKED', quantity: 1, date: day(-16) },
  { groceryName: 'Coffee', type: 'USED', quantity: 1, date: day(-1) },

  { groceryName: 'Lettuce', type: 'RESTOCKED', quantity: 1, date: day(-15) },
  { groceryName: 'Lettuce', type: 'WASTED', quantity: 1, date: day(-9) },
  { groceryName: 'Lettuce', type: 'RESTOCKED', quantity: 1, date: day(-8) },
  { groceryName: 'Lettuce', type: 'WASTED', quantity: 1, date: day(-3) },

  { groceryName: 'Bread', type: 'RESTOCKED', quantity: 1, date: day(-12) },
  { groceryName: 'Bread', type: 'WASTED', quantity: 1, date: day(-6) },

  // what happened to the groceries currently in the fridge
  { groceryName: 'Milk', type: 'USED', quantity: 1, date: day(0) },
  { groceryName: 'Chicken breast', type: 'USED', quantity: 0.5, date: day(0) },
  { groceryName: 'Spinach', type: 'USED', quantity: 100, date: day(-5) },
  { groceryName: 'Tomatoes', type: 'USED', quantity: 2, date: day(-1) },
  { groceryName: 'Eggs', type: 'USED', quantity: 4, date: day(-2) },
  { groceryName: 'Apples', type: 'USED', quantity: 2, date: day(0) },
  { groceryName: 'Rice', type: 'USED', quantity: 0.5, date: day(-10) },
  { groceryName: 'Cheddar', type: 'USED', quantity: 1, date: day(-1) },
  { groceryName: 'Yogurt', type: 'USED', quantity: 3, date: day(-2) },
  { groceryName: 'Yogurt', type: 'WASTED', quantity: 1, date: day(-4) }
];

async function seed() {
  await sequelize.sync({ force: true }); // drop and recreate every table

  const demo = await Holder.create({ username: 'demo', reminderDaysBefore: 2 });

  for (const { boughtOn, ...data } of groceries) {
    await Grocery.create({ ...data, holderId: demo.id });
    // every grocery that was added counts as a purchase (RESTOCKED)
    await UsageEvent.create({
      holderId: demo.id,
      groceryName: data.name,
      type: 'RESTOCKED',
      quantity: data.historicQuantity,
      date: boughtOn
    });
  }

  for (const event of pastEvents) {
    await UsageEvent.create({ ...event, holderId: demo.id });
  }

  console.log(`Seeded holder "demo" with ${groceries.length} groceries and ${groceries.length + pastEvents.length} usage events.`);
  await sequelize.close();
}

seed().catch((error) => {
  console.error('Seeding failed:', error);
  process.exit(1);
});
