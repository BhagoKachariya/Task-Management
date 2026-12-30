import { RequestHandler } from 'express';
import { z } from 'zod';
import * as todo from '../services/todo';

const querySchema = z.object({
  user: z.string().optional(),
  date: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
});

export const listTodos: RequestHandler = async (req, res) => {
  const { user, date, page } = querySchema.parse(req.query);
  const result = await todo.listTodos(user, date, page);
  res.json(result);
};
export const listEods: RequestHandler = async (req, res) => {
  const { user, date, page } = querySchema.parse(req.query);
  const result = await todo.listEods(user, date, page);
  res.json(result);
};
