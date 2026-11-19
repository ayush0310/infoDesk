// Runs in each integration test worker before any app module is imported.
import { TEST_DATABASE_URL, TEST_MEDIA_DIR } from './test-env.js';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.MEDIA_DIR = TEST_MEDIA_DIR;
process.env.HOSPITAL_SLUG = 'sadar-ramgarh';
