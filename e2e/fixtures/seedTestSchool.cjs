// Playwright globalSetup — runs once before any spec file, seeds one
// deterministic school + admin + academic data directly in the backend's
// database (same dev database the backend's own webServer instance points
// at, via NODE_ENV=test + DB_NAME_TEST override — see playwright.config.cjs
// for why: vx_school_test isn't provisioned on this shared-hosting
// account). Writes the seeded identifiers to testSchoolData.json so the
// actual spec files (a separate process/context) can read known,
// stable credentials.
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

const BACKEND_DIR = path.resolve(__dirname, '../../../backend');
// Reuses the backend's own installed bcrypt (a native-binary package)
// rather than adding a second copy as a frontend devDependency purely for
// this one seeding script.
// eslint-disable-next-line import/no-dynamic-require, global-require
const bcrypt = require(path.join(BACKEND_DIR, 'node_modules/bcrypt'));
dotenv.config({ path: path.join(BACKEND_DIR, '.env') });
process.env.NODE_ENV = 'test';
process.env.DB_NAME_TEST = process.env.DB_NAME;

const E2E_SCHOOL_NAME = '[E2E-TEST] Canteen School';
const E2E_ADMIN_EMAIL = 'e2e-admin@vx-test.invalid';
const E2E_ADMIN_PASSWORD = 'E2eTestPass123!';
const DATA_FILE = path.join(__dirname, 'testSchoolData.json');

module.exports = async function globalSetup() {
  // eslint-disable-next-line import/no-dynamic-require, global-require
  const {
    sequelize, School, User, Role, AcademicYear, Level, Class, Student, StudentClassAssignment, Account, CashAccount,
  } = require(path.join(BACKEND_DIR, 'src/models'));
  // eslint-disable-next-line import/no-dynamic-require, global-require
  const { seedDefaultChartOfAccounts } = require(path.join(BACKEND_DIR, 'src/utils/defaultChartOfAccounts'));

  await sequelize.authenticate();

  // Idempotent: wipe any leftover school from a previous crashed run before
  // seeding fresh, so every run starts from the exact same known state.
  const existing = await School.findOne({ where: { name: E2E_SCHOOL_NAME } });
  if (existing) await existing.destroy();

  const role = await Role.findOne({ where: { name: 'SCHOOL_ADMIN' } });
  if (!role) throw new Error('SCHOOL_ADMIN role is not seeded in this database');

  const school = await School.create({
    name: E2E_SCHOOL_NAME,
    code: 'E2E',
    status: 'active',
    studentPopulation: 50,
  });

  const passwordHash = await bcrypt.hash(E2E_ADMIN_PASSWORD, 4);
  const admin = await User.create({
    schoolId: school.id, email: E2E_ADMIN_EMAIL, passwordHash, status: 'active', fullName: 'E2E Test Admin',
  });
  await admin.addRole(role);

  const academicYear = await AcademicYear.create({
    schoolId: school.id, name: 'E2E 2026/2027', startDate: '2026-09-01', endDate: '2027-07-31', isCurrent: true,
  });

  const level = await Level.create({
    schoolId: school.id, name: 'E2E Level', category: 'PRIMARY', sequenceOrder: 1,
  });
  const klass = await Class.create({ schoolId: school.id, levelId: level.id, name: 'E2E 1A' });

  const studentBase = {
    schoolId: school.id,
    gender: 'FEMALE',
    dateOfBirth: '2015-01-01',
    emergencyContactName: 'E2E Guardian',
    emergencyContactPhone: '0240000000',
    admissionDate: '2023-09-01',
  };
  const student1 = await Student.create({
    ...studentBase, studentNumber: 'E2E-STU-1', firstName: 'Ama', lastName: 'Mensah',
  });
  const student2 = await Student.create({
    ...studentBase, studentNumber: 'E2E-STU-2', firstName: 'Kofi', lastName: 'Owusu',
  });
  await StudentClassAssignment.bulkCreate([
    {
      schoolId: school.id, studentId: student1.id, classId: klass.id, academicYearId: academicYear.id,
    },
    {
      schoolId: school.id, studentId: student2.id, classId: klass.id, academicYearId: academicYear.id,
    },
  ]);

  await seedDefaultChartOfAccounts(Account, school.id);
  const pettyCash = await Account.findOne({ where: { schoolId: school.id, code: '1000' } });
  await CashAccount.create({
    schoolId: school.id, name: 'E2E Petty Cash', accountId: pettyCash.id, kind: 'CASH',
  });

  fs.writeFileSync(DATA_FILE, JSON.stringify({
    schoolId: school.id,
    schoolCode: school.code,
    schoolName: school.name,
    adminEmail: E2E_ADMIN_EMAIL,
    adminPassword: E2E_ADMIN_PASSWORD,
    student1Name: `${student1.firstName} ${student1.lastName}`,
    student2Name: `${student2.firstName} ${student2.lastName}`,
  }, null, 2));

  // Deliberately NOT closing the connection here — mirrors the same fix
  // applied to the backend's Jest globalSetup/globalTeardown pair (see
  // backend/tests/setup/globalSetup.js): if Playwright reuses this same
  // Node module cache for globalTeardown within one invocation, closing
  // here would break teardownTestSchool.cjs's own connection. Only
  // teardown closes it.
};

module.exports.E2E_SCHOOL_NAME = E2E_SCHOOL_NAME;
module.exports.DATA_FILE = DATA_FILE;
