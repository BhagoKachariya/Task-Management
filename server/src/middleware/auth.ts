import { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { Role, User } from '../models/User';
import { AppError } from '../utils/AppError';

export const protect: RequestHandler = async (req, res, next) => {
  const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
  if (!token) throw new AppError(401, 'Sign in to continue');
  let id: string;
  try {
    id = (jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }) as { sub: string }).sub;
  } catch {
    throw new AppError(401, 'Your session has expired');
  }
  // Read role and status from the database so changes apply immediately
  const user = await User.findById(id);
  if (!user) throw new AppError(401, 'Account not found');
  if (!user.isActive) throw new AppError(401, 'Your account is deactivated. Contact an admin.');
  if (user.status === 'rejected') throw new AppError(401, 'Your account was rejected. Contact an admin.');
  res.locals.user = user;
  next();
};

export const allow = (...roles: Role[]): RequestHandler => (_req, res, next) => {
  if (!roles.includes(res.locals.user.role)) throw new AppError(403, 'You do not have permission');
  next();
};
