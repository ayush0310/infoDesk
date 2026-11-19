import { execSync } from 'node:child_process';
import { TEST_DATABASE_URL } from './test-env.js';

/** Apply migrations to the test database once before the integration suite. */
export default function setup() {
  execSync('npx prisma migrate deploy', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
  });
}
