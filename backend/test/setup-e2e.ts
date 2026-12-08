import { config } from 'dotenv';

// Runs before every e2e file: point the app at the test database, never the development one.
config({ path: '.env', quiet: true });

const testUrl = process.env.DATABASE_URL_TEST;
if (!testUrl) throw new Error('DATABASE_URL_TEST must be set in backend/.env to run e2e tests');
if (testUrl === process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL_TEST must point to a different database than DATABASE_URL');
}

process.env.DATABASE_URL = testUrl;
process.env.NODE_ENV = 'test';
