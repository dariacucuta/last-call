// One line of history: "on this day, the holder used / wasted / bought X of something".
// We store the grocery's NAME (not its id), so the history survives
// even after the grocery itself is deleted. This powers the shopping
// list predictions and the Rescue Report stats.
const { DataTypes } = require('sequelize');
const sequelize = require('../database');
const { USAGE_TYPES } = require('./constants');
const { today } = require('../services/dates');

const UsageEvent = sequelize.define('UsageEvent', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  groceryName: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: { notEmpty: { msg: 'groceryName cannot be empty' } }
  },
  type: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: {
      isIn: { args: [USAGE_TYPES], msg: `type must be one of: ${USAGE_TYPES.join(', ')}` }
    }
  },
  quantity: {
    type: DataTypes.FLOAT,
    allowNull: false,
    validate: {
      isFloat: { msg: 'quantity must be a number' },
      min: { args: [0], msg: 'quantity cannot be negative' }
    }
  },
  date: {
    type: DataTypes.DATEONLY,
    allowNull: false,
    defaultValue: () => today()
  }
}, {
  timestamps: false // the `date` field is enough
});

module.exports = UsageEvent;
