// A session is created when a holder logs in.
// The random token is what the browser sends in the Authorization header.
const { DataTypes } = require('sequelize');
const sequelize = require('../database');

const Session = sequelize.define('Session', {
  token: {
    type: DataTypes.STRING,
    primaryKey: true
  }
  // holderId is added by the association in models/index.js
});

module.exports = Session;
