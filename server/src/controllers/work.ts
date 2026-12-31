import { RequestHandler } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Task, STATUSES, PRIORITIES } from '../models/Task';
import { Project } from '../models/Project';
import { User } from '../models/User';
import * as tasks from '../services/tasks';
import { projectSchema, projectUpdateSchema, taskSchema } from '../validators/work';
import { AppError } from '../utils/AppError';

type ById = RequestHandler<{ id: string }>;
const names = (list: { _id: unknown; fullName: string }[]) => list.map((u) => ({ id: String(u._id), name: u.fullName }));
const PROJECT_STATUS_ORDER: Record<string, number> = { Active: 0, Planned: 1, Completed: 2, Archived: 3 };

const serializeProject = (project: InstanceType<typeof Project>, counts?: Record<string, number>) => ({
  id: project.id,
  name: project.name,
  key: project.key,
  description: project.description ?? '',
  status: project.status,
  createdAt: (project as unknown as { createdAt?: Date }).createdAt,
  updatedAt: (project as unknown as { updatedAt?: Date }).updatedAt,
  tasks: counts?.total ?? 0,
  completed: counts?.completed ?? 0,
  pending: (counts?.total ?? 0) - (counts?.completed ?? 0),
  todo: counts?.todo ?? 0,
  inProgress: counts?.inProgress ?? 0,
  inReview: counts?.inReview ?? 0,
  overdue: counts?.overdue ?? 0,
  progress: counts?.total ? Math.round((counts.completed / counts.total) * 100) : 0,
});

export const listProjects: RequestHandler = async (_req, res) => {
  const a: tasks.Actor = res.locals.user;
  const projects = await Project.find({ manager: a.id });
  projects.sort((x, y) => {
    const order = (PROJECT_STATUS_ORDER[x.status] ?? 9) - (PROJECT_STATUS_ORDER[y.status] ?? 9);
    return order || x.name.localeCompare(y.name);
  });
  // Aggregation pipelines do not cast strings to ObjectIds automatically.
  const owner = new mongoose.Types.ObjectId(a.id);
  const counts = await Task.aggregate<{
    _id: unknown; total: number; completed: number; todo: number; inProgress: number; inReview: number; overdue: number;
  }>([
    {
      $match: {
        project: { $in: projects.map((p) => p._id) },
        $or: [{ assignedTo: owner }, { createdBy: owner }],
      },
    },
    {
      $group: {
        _id: '$project',
        total: { $sum: 1 },
        completed: { $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] } },
        todo: { $sum: { $cond: [{ $eq: ['$status', 'To Do'] }, 1, 0] } },
        inProgress: { $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] } },
        inReview: { $sum: { $cond: [{ $eq: ['$status', 'In Review'] }, 1, 0] } },
        overdue: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $ne: ['$status', 'Completed'] },
                  { $ne: [{ $ifNull: ['$dueDate', null] }, null] },
                  { $lt: ['$dueDate', tasks.startOfToday()] },
                ],
              },
              1,
              0,
            ],
          },
        },
      },
    },
  ]);
  res.json(
    projects.map((project) => {
      const c = counts.find((item) => String(item._id) === project.id);
      return serializeProject(project, c as unknown as Record<string, number> | undefined);
    }),
  );
};

export const createProject: RequestHandler = async (req, res) => {
  const a: tasks.Actor = res.locals.user;
  const data = projectSchema.parse(req.body);
  if (await Project.exists({ manager: a.id, key: data.key })) {
    throw new AppError(409, `You already have a project with key ${data.key}. Choose a different key.`);
  }
  const project = await Project.create({ ...data, manager: a.id, members: [a.id] });
  res.status(201).json(serializeProject(project));
};

export const updateProject: ById = async (req, res) => {
  const a: tasks.Actor = res.locals.user;
  const data = projectUpdateSchema.parse(req.body);
  const project = await Project.findOne({ _id: req.params.id, manager: a.id });
  if (!project) throw new AppError(404, 'Project not found');
  if (data.key && data.key !== project.key) {
    if (await Project.exists({ manager: a.id, key: data.key, _id: { $ne: project._id } })) {
      throw new AppError(409, `You already have a project with key ${data.key}. Choose a different key.`);
    }
  }
  project.set(data);
  await project.save({ validateModifiedOnly: true });
  res.status(204).end();
};

export const removeProject: ById = async (req, res) => {
  const a: tasks.Actor = res.locals.user;
  const project = await Project.findOne({ _id: req.params.id, manager: a.id });
  if (!project) throw new AppError(404, 'Project not found');
  // Keep the user's tasks: they become unassigned from the project instead of being deleted.
  await Task.updateMany(
    { project: project._id, $or: [{ assignedTo: a.id }, { createdBy: a.id }] },
    { $set: { project: null } },
  );
  await project.deleteOne();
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
    and.push({ $or: [{ title: re }, { taskId: re }, { description: re }, { branchName: re }] });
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
      projectKey: projects.find((p) => p.id === String(t.project))?.key,
      overdue: t.status !== 'Completed' && !!t.dueDate && t.dueDate < tasks.startOfToday(),
      editable: tasks.editable(a, t, managed),
    })),
  });
};

export const createTask: RequestHandler = async (req, res) => {
  const task = await tasks.createTask(res.locals.user, taskSchema.parse(req.body));
  res.status(201).json({ id: String(task._id), taskId: task.taskId });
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
