import { Todo } from '../models/Todo';
import { Eod } from '../models/Eod';
import { z } from 'zod';
import { User } from '../models/User';
import { AppError } from '../utils/AppError';

const querySchema = z.object({
  user: z.string().optional(),
  date: z.string().optional(), // ISO date string
  page: z.coerce.number().int().min(1).default(1),
});

export async function listTodos(userId: string | undefined, date: string | undefined, page: number) {
  const limit = 20;
  const filter: Record<string, unknown> = {};
  if (userId) filter.user = userId;
  if (date) {
    const d = new Date(date + 'T00:00:00.000Z');
    filter.date = { $gte: d, $lt: new Date(d.getTime() + 86400000) };
  }
  const [items, total] = await Promise.all([
    Todo.find(filter).sort({ date: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate('user', 'fullName email role'),
    Todo.countDocuments(filter),
  ]);
  return { items, total, pages: Math.max(1, Math.ceil(total / limit)) };
}

export async function listEods(userId: string | undefined, date: string | undefined, page: number) {
  const limit = 20;
  const filter: Record<string, unknown> = {};
  if (userId) filter.user = userId;
  if (date) {
    const d = new Date(date + 'T00:00:00.000Z');
    filter.date = { $gte: d, $lt: new Date(d.getTime() + 86400000) };
  }
  const [items, total] = await Promise.all([
    Eod.find(filter).sort({ date: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate('user', 'fullName email role'),
    Eod.countDocuments(filter),
  ]);
  return { items, total, pages: Math.max(1, Math.ceil(total / limit)) };
}
