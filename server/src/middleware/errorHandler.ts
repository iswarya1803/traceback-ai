import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { config } from '../config/env.js';

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly code = 'APP_ERROR'
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    error: 'Resource not found',
    code: 'NOT_FOUND'
  });
}

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Validation failed',
      code: 'VALIDATION_ERROR',
      details: err.issues.map((i) => ({
        path: i.path.join('.'),
        message: i.message
      }))
    });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: err.message,
      code: err.code
    });
    return;
  }

  if (err.message?.toLowerCase().includes('image') || err.message?.toLowerCase().includes('attempt')) {
    res.status(400).json({
      error: err.message,
      code: 'BAD_REQUEST'
    });
    return;
  }

  console.error('[ServerError]', err);
  res.status(500).json({
    error: config.nodeEnv === 'production' ? 'Internal server error' : err.message || 'Internal server error',
    code: 'INTERNAL_ERROR'
  });
}
