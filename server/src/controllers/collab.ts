import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';
import multer from 'multer';
import { RequestHandler } from 'express';
import { z } from 'zod';
import { Task } from '../models/Task';
import { User } from '../models/User';
import { ActivityLog, Comment, Notification } from '../models/Activity';
import { findTask, managedIds, startOfToday, visible } from '../services/tasks';
import { log, notify } from '../services/events';
import { AppError } from '../utils/AppError';

export const UPLOADS = path.join(process.cwd(), 'src', 'uploads');
fs.mkdirSync(UPLOADS, { recursive: true });
const TYPES = ['.png', '.jpg', '.jpeg', '.pdf', '.txt', '.docx', '.xlsx'];

export const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS,
    filename: (_req, file, done) => done(null, randomUUID() + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  defParamCharset: 'utf8',
  fileFilter: (_req, file, done) => {
    if (TYPES.includes(path.extname(file.originalname).toLowerCase())) done(null, true);
    else done(new AppError(400, `Allowed file types: ${TYPES.join(', ')}`));
  },
}).single('file');

// Runs before any handler, so nothing is written for a task the user cannot see
export const loadTask: RequestHandler<{ id: string }> = async (req, res, next) => {
  const actor = res.locals.user;
  res.locals.task = await findTask(actor, req.params.id, await managedIds(actor));
  next();
};

const withNames = async <T extends { toObject(): object }>(list: T[], field: 'author' | 'actor') => {
  const rows = list.map((x) => x.toObject() as Record<string, unknown>);
  const users = await User.find({ _id: { $in: rows.map((r) => r[field]) } });
  return rows.map((r) => ({ ...r, id: String(r._id), by: users.find((u) => u.id === String(r[field]))?.fullName ?? 'Former member' }));
};

export const details: RequestHandler = async (_req, res) => {
  const task = res.locals.task;
  const [comments, activity] = await Promise.all([
    Comment.find({ task: task._id }).sort('createdAt'),
    ActivityLog.find({ task: task._id }).sort('-createdAt').limit(30),
  ]);
  res.json({
    comments: await withNames(comments, 'author'), activity: await withNames(activity, 'actor'),
    attachments: task.attachments.map((a: { id: string; name: string }) => ({ id: a.id, name: a.name })),
  });
};
export const listComments: RequestHandler = async (_req, res) => {
  res.json(await withNames(await Comment.find({ task: res.locals.task._id }).sort('createdAt'), 'author'));
};
export const addComment: RequestHandler = async (req, res) => {
  const { text } = z.object({ text: z.string().trim().min(1).max(2000) }).parse(req.body);
  const { task, user } = res.locals;
  await Comment.create({ task: task._id, author: user.id, text });
  await log(task._id, user.id, 'added a comment');
  await notify([task.assignedTo, task.createdBy], user.id, task._id, `New comment on ${task.taskId}`);
  res.status(201).end();
};
export const addAttachment: RequestHandler = async (req, res) => {
  if (!req.file) throw new AppError(400, 'Choose a file');
  const { task, user } = res.locals;
  task.attachments.push({ name: req.file.originalname, file: req.file.filename });
  await task.save();
  await log(task._id, user.id, `attached ${req.file.originalname}`);
  res.status(201).end();
};
export const download: RequestHandler<{ id: string; fileId: string }> = async (req, res) => {
  const found = res.locals.task.attachments.id(req.params.fileId);
  if (!found) throw new AppError(404, 'File not found');
  res.download(path.join(UPLOADS, found.file), found.name);
};

export const listNotifications: RequestHandler = async (_req, res) => {
  const user = res.locals.user.id;
  const today = startOfToday();
  const due = await Task.find({ assignedTo: user, status: { $ne: 'Completed' }, dueDate: { $lte: new Date(+today + 2 * 86400000) } });
  // One reminder per task, deadline and kind, created when the bell is checked
  await Promise.all(due.map((t) => {
    const late = t.dueDate! < today;
    const key = `${late ? 'overdue' : 'soon'}:${t.id}:${t.dueDate!.toISOString()}`;
    const message = `${t.taskId} ${late ? 'is overdue' : 'is due soon'}`;
    return Notification.updateOne({ user, key }, { $setOnInsert: { task: t._id, message } }, { upsert: true });
  }));
  const [items, unread] = await Promise.all([
    Notification.find({ user }).sort('-createdAt').limit(20),
    Notification.countDocuments({ user, read: false }),
  ]);
  res.json({ unread, items: items.map((n) => ({ id: n.id, message: n.message, read: n.read })) });
};
export const readNotification: RequestHandler<{ id: string }> = async (req, res) => {
  await Notification.updateOne({ _id: req.params.id, user: res.locals.user.id }, { read: true });
  res.status(204).end();
};
export const recentActivity: RequestHandler = async (_req, res) => {
  const actor = res.locals.user;
  const filter = actor.role === 'admin' ? {} : { task: { $in: await Task.find(visible(actor, await managedIds(actor))).distinct('_id') } };
  const list = await ActivityLog.find(filter).sort('-createdAt').limit(10);
  const tasks = await Task.find({ _id: { $in: list.map((a) => a.task) } });
  const rows = await withNames(list, 'actor');
  res.json(rows.map((r, i) => ({ ...r, taskId: tasks.find((t) => t.id === String(list[i].task))?.taskId ?? 'deleted task' })));
};
