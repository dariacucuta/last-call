// A grocery is one batch of a product the holder bought (e.g. "6 eggs").
const { DataTypes } = require('sequelize');
const sequelize = require('../database');
const { UNITS, CATEGORIES } = require('./constants');

const Grocery = sequelize.define('Grocery', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: {
      notNull: { msg: 'Name is required' },
      notEmpty: { msg: 'Name cannot be empty' }
    }
  },
  // How many were bought in this batch. Never changes after creation.
  historicQuantity: {
    type: DataTypes.FLOAT, // FLOAT because units like kg or L can be 0.5
    allowNull: false,
    validate: {
      notNull: { msg: 'historicQuantity is required' },
      isFloat: { msg: 'historicQuantity must be a number' },
      min: { args: [0], msg: 'historicQuantity cannot be negative' }
    }
  },
  // How many are left right now.
  availableQuantity: {
    type: DataTypes.FLOAT,
    allowNull: false,
    validate: {
      notNull: { msg: 'availableQuantity is required' },
      isFloat: { msg: 'availableQuantity must be a number' },
      min: { args: [0], msg: 'availableQuantity cannot be negative' }
    }
  },
  expirationDate: {
    type: DataTypes.DATEONLY, // only the day, no time: 'YYYY-MM-DD'
    allowNull: false,
    validate: {
      notNull: { msg: 'expirationDate is required' },
      isDate: { msg: 'expirationDate must be a valid date (YYYY-MM-DD)' }
    }
  },
  unit: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'pcs',
    validate: {
      isIn: { args: [UNITS], msg: `unit must be one of: ${UNITS.join(', ')}` }
    }
  },
  category: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'other',
    validate: {
      isIn: { args: [CATEGORIES], msg: `category must be one of: ${CATEGORIES.join(', ')}` }
    }
  }
  // holderId is added by the association in models/index.js
}, {
  // Model-level validation: checks that need more than one field
  validate: {
    availableNotMoreThanBought() {
      if (this.availableQuantity > this.historicQuantity) {
        throw new Error('availableQuantity cannot be greater than historicQuantity');
      }
    }
  }
});

module.exports = Grocery;
