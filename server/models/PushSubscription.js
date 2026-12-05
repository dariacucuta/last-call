// A browser that agreed to receive push notifications for a holder.
// `endpoint` is the push service URL, `keys` are the encryption keys
// the browser gave us. One holder can have several (laptop, phone...).
const { DataTypes } = require('sequelize');
const sequelize = require('../database');

const PushSubscription = sequelize.define('PushSubscription', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  endpoint: {
    type: DataTypes.TEXT,
    allowNull: false,
    unique: true,
    validate: { isUrl: { msg: 'endpoint must be a URL' } }
  },
  keys: {
    type: DataTypes.JSON, // { p256dh: '...', auth: '...' }
    allowNull: false
  }
});

module.exports = PushSubscription;
