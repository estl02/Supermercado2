require('dotenv').config();
const { Sequelize } = require('sequelize');

// Por enquanto: SQLite local (arquivo dev.sqlite).
// Na etapa do Supabase, troque por: new Sequelize(process.env.DATABASE_URL, { dialect: 'postgres', ... })
const sequelize = new Sequelize({ dialect: 'sqlite', storage: 'dev.sqlite', logging: false });

module.exports = sequelize;
