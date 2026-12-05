// Remembers which notifications were already sent, so the daily check
// never warns about the same grocery at the same stage twice.
const { DataTypes } = require('sequelize');
const sequelize = require('../database');
const { NOTIFICATION_STAGES } = require('./constants');

const NotificationLog = sequelize.define('NotificationLog', {
  // id: Sequelize adds an auto-increment integer id automatically
  stage: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: {
      isIn: { args: [NOTIFICATION_STAGES], msg: `stage must be one of: ${NOTIFICATION_STAGES.join(', ')}` }
    }
  },
  sentAt: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW
  }
  // holderId and groceryId are added by the associations in models/index.js
}, {
  timestamps: false
});

module.exports = NotificationLog;
