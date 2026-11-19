import type { ErrorRequestHandler, RequestHandler } from 'express';
import { z } from 'zod';
import { logger } from './logger.js';

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code = 'error',
  ) {
    super(message);
  }
}

export const notFound: RequestHandler = (_req, _res, next) => {
  next(new HttpError(404, 'Not found', 'not_found'));
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
    return;
  }
  if (err instanceof z.ZodError) {
    res.status(400).json({
      error: { code: 'validation', message: 'Invalid input', issues: z.flattenError(err) },
    });
    return;
  }
  // Database constraint errors (Prisma codes) → clear 409 messages for the admin.
  const code = (err as { code?: unknown }).code;
  if (code === 'P2002') {
    res.status(409).json({ error: { code: 'duplicate', message: 'This value is already used' } });
    return;
  }
  if (code === 'P2003') {
    res.status(409).json({
      error: {
        code: 'in_use',
        message: 'It is still used somewhere else; remove those links first',
      },
    });
    return;
  }
  if (code === 'LIMIT_FILE_SIZE') {
    res.status(413).json({ error: { code: 'too_large', message: 'The file is too large' } });
    return;
  }
  // Errors from Express middleware (static files, JSON body parser) carry a 4xx status.
  const status = (err as { status?: unknown }).status;
  if (typeof status === 'number' && status >= 400 && status < 500) {
    res.status(status).json({ error: { code: 'request', message: 'Bad request' } });
    return;
  }
  logger.error({ err }, 'Unhandled error');
  res.status(500).json({ error: { code: 'internal', message: 'Internal server error' } });
};
