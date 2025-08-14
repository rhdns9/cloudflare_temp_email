const path = require('path');
require('dotenv').config();

const config = {
  PORT: process.env.PORT || 3000,
  JWT_SECRET: process.env.JWT_SECRET || 'dev_secret_change_me',
  DB_PATH: process.env.DB_PATH || path.join(process.cwd(), 'data.sqlite'),
  APP_NAME: process.env.APP_NAME || 'MyApp'
};

module.exports = config;