import express, { type Express, type RequestHandler, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from './env.js';

/**
 * Single-service hosting (a Node host without nginx, e.g. a PaaS running `npm start`): when the
 * patient and admin apps have been built, the API serves them on the same origin, with the same
 * paths and caching as infra/nginx. In Docker, nginx serves them and these folders don't exist
 * in the API image, so this does nothing there.
 */
export function serveWebApps(app: Express) {
  const patientDir = path.join(REPO_ROOT, 'apps', 'patient', 'dist');
  const adminDir = path.join(REPO_ROOT, 'apps', 'admin', 'dist');
  if (!fs.existsSync(path.join(patientDir, 'index.html'))) return;

  if (fs.existsSync(path.join(adminDir, 'index.html'))) {
    app.use('/admin', staticApp(adminDir));
  }

  const patient = staticApp(patientDir);
  app.use((req, res, next) => {
    // /api and /media belong to the API (handled further down); /admin to the admin app.
    if (/^\/(api|media|admin)(\/|$)/.test(req.path)) return next();
    patient(req, res, next);
  });
}

/** Static files, then index.html for any other page (SPA fallback). */
function staticApp(dir: string): RequestHandler {
  const files = express.static(dir, {
    index: false,
    setHeaders: (res, filePath) => {
      securityHeaders(res);
      // Hashed build assets never change; everything else (sw.js, manifest, icons) revalidates.
      const hashed = filePath.includes(`${path.sep}assets${path.sep}`);
      res.set('Cache-Control', hashed ? 'public, max-age=31536000, immutable' : 'no-cache');
    },
  });
  return (req, res, next) => {
    files(req, res, () => {
      const isPage = req.method === 'GET' || req.method === 'HEAD';
      // A missing hashed asset is a real 404, not the app's page.
      if (!isPage || req.path.startsWith('/assets/')) return next();
      securityHeaders(res);
      res.set('Cache-Control', 'no-cache');
      res.sendFile(path.join(dir, 'index.html'));
    });
  };
}

/** The same headers nginx adds (infra/nginx/common.conf). */
function securityHeaders(res: Response) {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
}
