// Loads every model and connects them with associations.
// Everywhere else in the server we write: const { Grocery } = require('./models');
const sequelize = require('../database');
const Holder = require('./Holder');
const Grocery = require('./Grocery');
const Session = require('./Session');
const UsageEvent = require('./UsageEvent');
const DismissedSuggestion = require('./DismissedSuggestion');
const PushSubscription = require('./PushSubscription');
const NotificationLog = require('./NotificationLog');

// --- Associations ---
// "A holder has many X" + "X belongs to a holder" adds a holderId column to X.
// allowNull: false -> every X must belong to someone.
// onDelete: 'CASCADE' -> deleting a holder deletes all of their data too.
const ownedByHolder = [Grocery, Session, UsageEvent, DismissedSuggestion, PushSubscription, NotificationLog];

for (const Model of ownedByHolder) {
  Holder.hasMany(Model, { foreignKey: { name: 'holderId', allowNull: false }, onDelete: 'CASCADE' });
  Model.belongsTo(Holder, { foreignKey: { name: 'holderId', allowNull: false } });
}

// A grocery can have many notification log lines (one per stage).
// If the grocery is deleted, its log lines are deleted too.
Grocery.hasMany(NotificationLog, { foreignKey: { name: 'groceryId', allowNull: false }, onDelete: 'CASCADE' });
NotificationLog.belongsTo(Grocery, { foreignKey: { name: 'groceryId', allowNull: false } });

module.exports = {
  sequelize,
  Holder,
  Grocery,
  Session,
  UsageEvent,
  DismissedSuggestion,
  PushSubscription,
  NotificationLog
};
