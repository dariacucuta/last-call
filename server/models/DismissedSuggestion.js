// Remembers that the holder clicked "✕ Remove suggestion" on the shopping list.
// We also store the REASON it was suggested, so if the reason changes
// (e.g. "expires soon" -> "expired") the suggestion can come back.
const { DataTypes } = require('sequelize');
const sequelize = require('../database');

const DismissedSuggestion = sequelize.define('DismissedSuggestion', {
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
  reason: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: { notEmpty: { msg: 'reason cannot be empty' } }
  },
  dismissedAt: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW
  }
}, {
  timestamps: false
});

module.exports = DismissedSuggestion;
