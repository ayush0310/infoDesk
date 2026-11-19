import { pino } from 'pino';
import { env } from './env.js';

/**
 * Structured logger. No PII: we never log request bodies, headers, cookies or client IPs.
 */
export const logger = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : env.LOG_LEVEL,
  redact: {
    paths: ['req.headers', 'req.body', 'password', '*.password', '*.passwordHash', 'token'],
    remove: true,
  },
});
