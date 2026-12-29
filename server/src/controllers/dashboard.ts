import { RequestHandler } from 'express';
import { getStats } from '../services/dashboard';
export const stats: RequestHandler = async (_req, res) => {
  res.json(await getStats(res.locals.user._id, res.locals.user.role === 'admin'));
};
