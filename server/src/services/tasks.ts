import fs from 'fs/promises';
import path from 'path';
import { Comment, Notification } from '../models/Activity';
import { log, notify } from './events';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Task } from '../models/Task';
import { Project } from '../models/Project';
import { User } from '../models/User';
import { taskSchema } from '../validators/work';
import { AppError } from '../utils/AppError';

export type Actor = { id: string; role: string };
type Input = z.infer<typeof taskSchema>;
const ALL = Object.keys(taskSchema.shape);

export const startOfToday = () => new Date(new Date().toISOString().slice(0, 10));

// Flowline is a personal workspace now: every user works on their own tasks.
// These helpers stay in place so existing callers keep working.
export const managedIds = async (_a: Actor) => [] as string[];

export function editable(a: Actor, t: { project?: unknown; createdBy: unknown; assignedTo: unknown }, _managed?: string[]) {
  if (String(t.assignedTo) === a.id || String(t.createdBy) === a.id) return ALL;
  return [];
}

export const visible = (a: Actor, _managed?: string[]) => ({
  $or: [{ assignedTo: a.id }, { createdBy: a.id }],
});

async function checkLinks(a: Actor, projectId: unknown, assignee: string) {
  const user = await User.findById(assignee);
  if (!user?.isActive) throw new AppError(400, 'Choose an active member');
  if (assignee !== a.id && a.role !== 'admin') throw new AppError(403, 'You can only assign tasks to yourself');
  if (!projectId) return null;
  const project = await Project.findOne({ _id: projectId, manager: a.id });
  if (!project) throw new AppError(400, 'Choose one of your own projects');
  if (project.status === 'Archived') throw new AppError(400, 'This project is archived. Choose another project or restore it first.');
  return project;
}

export async function createTask(a: Actor, data: Input) {
  if (!data.title) throw new AppError(400, 'Title is required');
  const assignedTo = data.assignedTo ?? a.id;
  const project = await checkLinks(a, data.project, assignedTo);
  const counter = await mongoose.connection.collection<{ _id: string; seq: number }>('counters')
    .findOneAndUpdate({ _id: 'task' }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: 'after' });
  const task = await Task.create({ ...data, assignedTo, createdBy: a.id, taskId: `${project?.key ?? 'TASK'}-${counter!.seq}` });
  await log(task._id, a.id, `created the task with status ${task.status}`);
  await notify([assignedTo], a.id, task._id, `You were assigned ${task.taskId}`);
  return task;
}

export async function findTask(a: Actor, id: string, managed: string[]) {
  const task = await Task.findOne({ _id: id, ...visible(a, managed) });
  if (!task) throw new AppError(404, 'Task not found');
  return task;
}

export async function updateTask(a: Actor, id: string, data: Input) {
  const managed = await managedIds(a);
  const task = await findTask(a, id, managed);
  const allowed = editable(a, task, managed);
  if (!allowed.length || Object.keys(data).some((k) => !allowed.includes(k))) throw new AppError(403, 'You cannot change those fields');
  const project = data.project === undefined ? task.project : data.project;
  const assignee = data.assignedTo === undefined ? task.assignedTo : (data.assignedTo ?? a.id);
  const projectChanged = String(project) !== String(task.project);
  if (projectChanged || String(assignee) !== String(task.assignedTo))
    await checkLinks(a, project, String(assignee));
  const before = { status: task.status, assignee: String(task.assignedTo), project: task.project ? String(task.project) : '' };
  task.set({ ...data, assignedTo: assignee });
  if (!task.isModified()) return;
  await task.save({ validateModifiedOnly: true });
  const changes: string[] = [];
  if (task.status !== before.status) {
    changes.push(`changed status from ${before.status} to ${task.status}`);
    await notify([task.assignedTo, task.createdBy], a.id, task._id, `${task.taskId} moved to ${task.status}`);
  }
  if (String(task.assignedTo) !== before.assignee) {
    const user = await User.findById(task.assignedTo);
    changes.push(`reassigned the task to ${user?.fullName}`);
    await notify([task.assignedTo], a.id, task._id, `You were assigned ${task.taskId}`);
  }
  if (projectChanged) {
    if (task.project) {
      const target = await Project.findById(task.project);
      changes.push(`moved the task to project ${target?.name ?? ''}`.trim());
    } else {
      changes.push('removed the task from its project');
    }
  }
  await log(task._id, a.id, changes.join(' and ') || 'updated the task');
}

export async function deleteTask(a: Actor, id: string) {
  const managed = await managedIds(a);
  const task = await findTask(a, id, managed);
  if (!editable(a, task, managed).includes('title')) throw new AppError(403, 'You cannot delete this task');
  await task.deleteOne();
  await Promise.all([
    Comment.deleteMany({ task: id }),
    Notification.deleteMany({ task: id }),
    ...task.attachments.map((f) => fs.rm(path.join(process.cwd(), 'src', 'uploads', f.file!), { force: true })),
  ]);
  await log(task._id, a.id, `deleted ${task.taskId}`);
}
