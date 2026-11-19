import { config as loadDotenv } from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

/** apps/api/src (or apps/api/dist) → repo root */
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

// Local development reads the repo-root .env if present. Real environment variables (Docker,
// tests) always win; a missing file is fine.
loadDotenv({ path: path.join(repoRoot, '.env'), quiet: true });

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3001),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  DATABASE_URL: z.string().default('postgresql://infodesk:infodesk@localhost:5432/infodesk'),
  /** Which hospital this deployment serves. */
  HOSPITAL_SLUG: z.string().min(1).default('sadar-ramgarh'),
  /** Comma-separated extra origins allowed by CORS. Empty = same-origin only (the default setup). */
  CORS_ORIGINS: z.string().default(''),
  /** Express "trust proxy" setting; nginx sits in front in Docker. */
  TRUST_PROXY: z.string().default('loopback, linklocal, uniquelocal'),
  /** Requests per minute per IP on public endpoints. Many patients share one hospital Wi-Fi IP. */
  PUBLIC_RATE_LIMIT: z.coerce.number().int().positive().default(600),
  MEDIA_DRIVER: z.enum(['local', 's3']).default('local'),
  MEDIA_DIR: z.string().default(path.join(repoRoot, 'media')),
  /** Public URL prefix for media, e.g. "/media" (local) or "https://cdn.example.org" (S3/R2). */
  MEDIA_PUBLIC_URL: z.string().default('/media'),
  /** S3 / Cloudflare R2 (MEDIA_DRIVER=s3). For R2 set S3_ENDPOINT and S3_REGION=auto. */
  S3_BUCKET: z.string().default(''),
  S3_REGION: z.string().default('auto'),
  S3_ENDPOINT: z.string().default(''),
  S3_ACCESS_KEY_ID: z.string().default(''),
  S3_SECRET_ACCESS_KEY: z.string().default(''),
  MAX_UPLOAD_MB: z.coerce.number().positive().default(10),
  /** Signs admin login cookies. If empty, a random one is used and logins reset on restart. */
  JWT_SECRET: z.string().default(''),
  /** Creates/updates this super_admin on seed (both must be set). */
  SEED_ADMIN_EMAIL: z.string().default(''),
  SEED_ADMIN_PASSWORD: z.string().default(''),
});

export type Env = z.infer<typeof schema>;

export const env: Env = schema.parse(process.env);
export const REPO_ROOT = repoRoot;
