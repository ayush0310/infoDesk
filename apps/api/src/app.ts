import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { env } from './env.js';
import { errorHandler, notFound } from './errors.js';
import { logger } from './logger.js';
import { adminRouter } from './admin/router.js';
import { publicRouter } from './routes/public/index.js';
import { serveWebApps } from './web.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY);
  app.set('etag', 'weak');

  app.use(
    pinoHttp({
      logger,
      autoLogging: { ignore: (req) => req.url === '/api/health' },
      // Only method, path and status — no IPs, headers or bodies (no PII in logs).
      serializers: {
        req: (req: { method: string; url: string }) => ({ method: req.method, url: req.url }),
        res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
      },
    }),
  );
  // Before helmet: the web apps get the same headers as under nginx, not the API's strict CSP.
  serveWebApps(app);
  app.use(helmet());

  const allowedOrigins = env.CORS_ORIGINS.split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  if (allowedOrigins.length > 0) {
    app.use('/api', cors({ origin: allowedOrigins, credentials: true }));
  }

  app.use(express.json({ limit: '1mb' }));

  // Local media (dev and single-server deployments). SVGs get a locked-down CSP so a
  // malicious upload can't run script when opened directly.
  if (env.MEDIA_DRIVER === 'local') {
    app.use(
      '/media',
      (_req, res, next) => {
        res.set('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
        res.set('Cross-Origin-Resource-Policy', 'same-site');
        next();
      },
      express.static(env.MEDIA_DIR, { maxAge: '7d', fallthrough: false, index: false }),
    );
  }

  app.use('/api/admin', adminRouter);

  app.use(
    '/api',
    rateLimit({
      windowMs: 60_000,
      limit: env.PUBLIC_RATE_LIMIT,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
    }),
    publicRouter,
  );

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
