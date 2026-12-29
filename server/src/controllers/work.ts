import { RequestHandler } from 'express';
import { z } from 'zod';
import { Task, STATUSES, PRIORITIES } from '../models/Task';
import { Project } from '../models/Project';
import { User } from '../models/User';
import * as tasks from '../services/tasks';
import { projectSchema, taskSchema } from '../validators/work';
import { AppError } from '../utils/AppError';

type ById = RequestHandler<{ id: string }>;
const mineProjects = (a: tasks.Actor) => (a.role === 'admin' ? {} : { $or: [{ manager: a.id }, { members: a.id }] });
const names = (list: { _id: unknown; fullName: string }[]) => list.map((u) => ({ id: String(u._id), name: u.fullName }));

export const options: RequestHandler = async (_req, res) => {
  const a: tasks.Actor = res.locals.user;
  const projects = await Project.find(mineProjects(a)).sort('name');
  const team = projects.flatMap((p) => [p.manager, ...p.members]);
  const users = await User.find(a.role === 'admin' ? { isActive: true } : { _id: { $in: [...team, a.id] }, isActive: true });
  res.json({ users: names(users), projects: projects.map((p) => ({ id: p.id, name: p.name })) });
};

export const listProjects: RequestHandler = async (_req, res) => {
  const projects = await Project.find(mineProjects(res.locals.user)).sort('-createdAt');
  const counts = await Task.aggregate([
    { $match: { project: { $in: projects.map((p) => p._id) } } },
    { $group: { _id: '$project', total: { $sum: 1 }, done: { $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] } } } },
  ]);
  res.json(projects.map((p) => {
    const c = counts.find((x) => String(x._id) === p.id);
    return { ...p.toObject(), id: p.id, tasks: c?.total ?? 0, progress: c ? Math.round((c.done / c.total) * 100) : 0 };
  }));
};
export const saveProject: RequestHandler<{ id?: string }> = async (req, res) => {
  const data = projectSchema.parse(req.body);
  if (data.startDate && data.endDate && data.endDate < data.startDate) throw new AppError(400, 'End date is before start date');
  if (!req.params.id) await Project.create(data);
  else if (!(await Project.findByIdAndUpdate(req.params.id, data, { runValidators: true }))) throw new AppError(404, 'Project not found');
  res.status(204).end();
};
export const removeProject: ById = async (req, res) => {
  if (await Task.exists({ project: req.params.id })) throw new AppError(409, 'This project has tasks. Set its status to Archived instead.');
  await Project.findByIdAndDelete(req.params.id);
  res.status(204).end();
};

const query = z.object({
  search: z.string().max(100).default(''), status: z.enum(['', ...STATUSES]).default(''),
  priority: z.enum(['', ...PRIORITIES]).default(''), project: z.string().regex(/^([a-f\d]{24})?$/).default(''),
  member: z.string().regex(/^([a-f\d]{24})?$/).default(''), view: z.enum(['', 'mine', 'created', 'assigned', 'overdue']).default(''),
  sort: z.enum(['-createdAt', 'dueDate']).default('-createdAt'), page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(10),
});
export const listTasks: RequestHandler = async (req, res) => {
  const a: tasks.Actor = res.locals.user;
  const q = query.parse(req.query);
  const managed = await tasks.managedIds(a);
  const and: object[] = [tasks.visible(a, managed)];
  if (q.search) {
    const re = new RegExp(q.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    and.push({ $or: [{ title: re }, { taskId: re }] });
  }
  if (q.status) and.push({ status: q.status });
  if (q.priority) and.push({ priority: q.priority });
  if (q.project) and.push({ project: q.project });
  if (q.member) and.push({ assignedTo: q.member });
  if (q.view === 'mine') and.push({ $or: [{ assignedTo: a.id }, { createdBy: a.id }] });
  if (q.view === 'created') and.push({ createdBy: a.id });
  if (q.view === 'assigned') and.push({ assignedTo: a.id });
  if (q.view === 'overdue') and.push({ assignedTo: a.id, status: { $ne: 'Completed' }, dueDate: { $lt: tasks.startOfToday() } });
  const filter = { $and: and };
  const [list, total] = await Promise.all([
    Task.find(filter).sort(q.sort).skip((q.page - 1) * q.limit).limit(q.limit).lean(),
    Task.countDocuments(filter),
  ]);
  const users = names(await User.find({ _id: { $in: list.flatMap((t) => [t.assignedTo, t.createdBy]) } }));
  const projects = await Project.find({ _id: { $in: list.map((t) => t.project) } });
  const name = (id: unknown) => users.find((u) => u.id === String(id))?.name;
  res.json({
    total,
    pages: Math.max(1, Math.ceil(total / q.limit)),
    items: list.map((t) => ({
      ...t, id: String(t._id), assigneeName: name(t.assignedTo), creatorName: name(t.createdBy),
      projectName: projects.find((p) => p.id === String(t.project))?.name,
      overdue: t.status !== 'Completed' && !!t.dueDate && t.dueDate < tasks.startOfToday(),
      editable: tasks.editable(a, t, managed),
    })),
  });
};
export const createTask: RequestHandler = async (req, res) => {
  await tasks.createTask(res.locals.user, taskSchema.parse(req.body));
  res.status(201).end();
};
export const updateTask: ById = async (req, res) => {
  await tasks.updateTask(res.locals.user, req.params.id, taskSchema.parse(req.body));
  res.status(204).end();
};
export const setStatus: ById = async (req, res) => {
  const { status } = z.object({ status: z.enum(STATUSES) }).parse(req.body);
  await tasks.updateTask(res.locals.user, req.params.id, { status });
  res.status(204).end();
};
export const removeTask: ById = async (req, res) => {
  await tasks.deleteTask(res.locals.user, req.params.id);
  res.status(204).end();
};
