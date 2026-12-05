// A holder is a user of the app. Each holder owns their own groceries.
const { DataTypes } = require('sequelize');
const sequelize = require('../database');

const Holder = sequelize.define('Holder', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  username: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    validate: {
      notNull: { msg: 'Username is required' },
      notEmpty: { msg: 'Username cannot be empty' },
      len: { args: [2, 40], msg: 'Username must have between 2 and 40 characters' },
      is: { args: /^[a-z0-9-]+$/i, msg: 'Username can only contain letters, digits and dashes' }
    }
  },
  // How many days before the expiration date we start warning the holder
  reminderDaysBefore: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 2,
    validate: {
      isInt: { msg: 'reminderDaysBefore must be a whole number' },
      min: { args: [0], msg: 'reminderDaysBefore cannot be negative' },
      max: { args: [30], msg: 'reminderDaysBefore can be at most 30' }
    }
  }
});

module.exports = Holder;
