const path = require('path');
const dotenv = require('dotenv');

const BACKEND_DIR = path.resolve(__dirname, '../../../backend');
dotenv.config({ path: path.join(BACKEND_DIR, '.env') });
process.env.NODE_ENV = 'test';
process.env.DB_NAME_TEST = process.env.DB_NAME;

const { E2E_SCHOOL_NAME } = require('./seedTestSchool.cjs');

module.exports = async function globalTeardown() {
  // eslint-disable-next-line import/no-dynamic-require, global-require
  const { sequelize, School } = require(path.join(BACKEND_DIR, 'src/models'));

  const school = await School.findOne({ where: { name: E2E_SCHOOL_NAME } });
  if (school) await school.destroy();

  await sequelize.close();
};
