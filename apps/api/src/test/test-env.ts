import os from 'node:os';
import path from 'node:path';

export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://infodesk:infodesk@localhost:5433/infodesk_test';

export const TEST_MEDIA_DIR = path.join(os.tmpdir(), 'infodesk-test-media');
