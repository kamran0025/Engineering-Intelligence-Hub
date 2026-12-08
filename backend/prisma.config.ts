import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// `PRISMA_DB=test` points the Prisma CLI at the e2e test database (npm run prisma:migrate:test).
const url = process.env.PRISMA_DB === 'test' ? process.env.DATABASE_URL_TEST : process.env.DATABASE_URL;

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url },
});
