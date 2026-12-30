import { RequestHandler } from 'express';
import { z } from 'zod';
import * as users from '../services/users';
import { toPublic } from '../services/auth';
import { ROLES } from '../models/User';
import { updateUserSchema, approveUserSchema } from '../validators/auth';

const querySchema = z.object({
  search: z.string().max(100).default(''),
  role: z.enum(['', ...ROLES]).default(''),
  page: z.coerce.number().int().min(1).default(1),
});

export const list: RequestHandler = async (req, res) => {
  const { search, role, page } = querySchema.parse(req.query);
  const result = await users.listUsers(search, role, page);
  res.json({ ...result, items: result.items.map(toPublic) });
};
export const get: RequestHandler<{ id: string }> = async (req, res) => {
  res.json({ user: toPublic(await users.findUser(req.params.id)) });
};
export const update: RequestHandler<{ id: string }> = async (req, res) => {
  const user = await users.updateUser(req.params.id, res.locals.user.id, updateUserSchema.parse(req.body));
  res.json({ user: toPublic(user) });
};
export const approve: RequestHandler<{ id: string }> = async (req, res) => {
  const user = await users.approveUser(req.params.id, res.locals.user.id, approveUserSchema.parse(req.body));
  res.json({ user: toPublic(user) });
};
export const remove: RequestHandler<{ id: string }> = async (req, res) => {
  await users.deleteUser(req.params.id, res.locals.user.id);
  res.status(204).end();
};
