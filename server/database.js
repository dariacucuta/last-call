// The single Sequelize instance used by the whole server.
// SQLite keeps the entire database in one file: server/database.sqlite
const path = require('path');
const { Sequelize } = require('sequelize');

const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage: path.join(__dirname, 'database.sqlite'),
  logging: false // set to console.log to see the SQL that Sequelize generates
});

module.exports = sequelize;
