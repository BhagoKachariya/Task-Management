import { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError';

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) return void res.status(400).json({ message: err.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join(', ') });
  if (err.name === 'CastError') return void res.status(400).json({ message: 'Invalid ID' });
  if (err.name === 'MulterError') return void res.status(400).json({ message: 'Upload one file of 5 MB or less' });
  if (err.code === 11000) return void res.status(409).json({ message: 'That record already exists' });
  const status = err instanceof AppError ? err.status : (err.status ?? 500);
  if (status >= 500) console.error(err);
  res.status(status).json({ message: status >= 500 ? 'Something went wrong' : err.message });
};
