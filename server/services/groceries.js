// Creating a grocery is used in two places:
//   POST /api/groceries               (the "+ Add grocery" form)
//   POST /api/shopping-list/purchases (the "✓ Bought it" button)
// so the logic lives here, in one function.
const { Op } = require('sequelize');
const { sequelize, Grocery, UsageEvent, DismissedSuggestion } = require('../models');
const { today } = require('./dates');

// Turns "2.5" into 2.5 and rounds to 3 decimals (0.1 + 0.2 = 0.3, not 0.30000000000000004).
// Empty values are left alone so the model validation can complain about them.
function toQuantity(value) {
  if (value === undefined || value === null || value === '') return value;
  const number = Number(value);
  return Number.isNaN(number) ? value : Math.round(number * 1000) / 1000;
}

async function createGrocery(holderId, body) {
  const quantity = toQuantity(body.historicQuantity ?? body.quantity);
  const name = typeof body.name === 'string' ? body.name.trim() : body.name;

  // A transaction: either BOTH rows are saved, or (if something fails) NEITHER is.
  return sequelize.transaction(async (transaction) => {
    const grocery = await Grocery.create({
      holderId,
      name,
      historicQuantity: quantity,
      availableQuantity: quantity, // a new batch is full
      unit: body.unit,
      category: body.category,
      expirationDate: body.expirationDate
    }, { transaction });

    // Every purchase goes into the history (used for "you buy this every X days")
    await UsageEvent.create({
      holderId,
      groceryName: grocery.name,
      type: 'RESTOCKED',
      quantity: grocery.historicQuantity,
      date: today()
    }, { transaction });

    // The holder bought it again, so old "remove suggestion" clicks for
    // this name no longer apply (next time it runs out, suggest it again).
    // (only this holder's dismissals, matching the name without caring about upper/lower case)
    await DismissedSuggestion.destroy({
      where: {
        holderId,
        [Op.and]: sequelize.where(sequelize.fn('lower', sequelize.col('groceryName')), grocery.name.toLowerCase())
      },
      transaction
    });

    return grocery;
  });
}

module.exports = { createGrocery, toQuantity };
