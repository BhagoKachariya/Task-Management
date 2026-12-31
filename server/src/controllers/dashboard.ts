import { RequestHandler } from 'express';
import { getStats } from '../services/dashboard';
export const stats: RequestHandler = async (_req, res) => {
  // Personal workspace: statistics always reflect the signed-in user's own tasks.
  res.json(await getStats(res.locals.user._id, false));
};
