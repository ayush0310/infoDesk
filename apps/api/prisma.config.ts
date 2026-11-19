import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';

// Load the repo-root .env for local development (Docker passes real env vars instead).
config({ path: '../../.env', quiet: true });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx --conditions=development src/seed/index.ts',
  },
  datasource: {
    url: process.env.DATABASE_URL ?? 'postgresql://infodesk:infodesk@localhost:5432/infodesk',
  },
});
