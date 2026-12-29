import { z } from 'zod';
import { PRIORITIES, STATUSES } from '../models/Task';
const id = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid ID');
const optId = z.preprocess((v) => v || null, id.nullable());
const date = z.preprocess((v) => v || null, z.coerce.date().nullable());
const hours = z.preprocess((v) => (v === '' ? null : v), z.coerce.number().min(0).nullable());

export const projectSchema = z.object({
  name: z.string().trim().min(2),
  key: z.string().trim().regex(/^[A-Za-z][A-Za-z0-9]{1,9}$/, 'Use 2 to 10 letters or digits'),
  description: z.string(), startDate: date, endDate: date, manager: optId, members: z.array(id),
  status: z.enum(['Planned', 'Active', 'Completed', 'Archived']),
});
export const taskSchema = z.object({
  title: z.string().trim().min(2), description: z.string(), project: optId, assignedTo: optId,
  priority: z.enum(PRIORITIES), status: z.enum(STATUSES), startDate: date, dueDate: date,
  estimatedHours: hours, actualHours: hours, tags: z.array(z.string().max(30)),
}).partial();
