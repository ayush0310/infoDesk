import type { RequestHandler } from 'express';

/**
 * Cache headers for public, read-only content. Express adds a weak ETag to every GET response
 * and answers `If-None-Match` with 304, so revalidation costs patients almost no data.
 */
export function publicCache(maxAgeSeconds = 60, staleSeconds = 600): RequestHandler {
  return (_req, res, next) => {
    res.set(
      'Cache-Control',
      `public, max-age=${maxAgeSeconds}, stale-while-revalidate=${staleSeconds}`,
    );
    next();
  };
}
