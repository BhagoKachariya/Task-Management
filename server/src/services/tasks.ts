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
export const managedIds = async (a: Actor) =>
  a.role === 'manager' ? (await Project.find({ manager: a.id }).distinct('_id')).map(String) : [];

export function editable(a: Actor, t: { project?: unknown; createdBy: unknown; assignedTo: unknown }, managed: string[]) {
  if (a.role === 'admin' || managed.includes(String(t.project))) return ALL;
  const assigned = String(t.assignedTo) === a.id;
  if (assigned && String(t.createdBy) === a.id) return ALL.filter((f) => f !== 'assignedTo' && f !== 'project');
  return assigned ? ['status', 'priority', 'actualHours'] : [];
}

export const visible = (a: Actor, managed: string[]) =>
  a.role === 'admin' ? {} : { $or: [{ assignedTo: a.id }, { createdBy: a.id }, { project: { $in: managed } }] };

async function checkLinks(a: Actor, projectId: unknown, assignee: string, managed: string[]) {
  const user = await User.findById(assignee);
  if (!user?.isActive) throw new AppError(400, 'Choose an active member');
  const manages = a.role === 'admin' || managed.includes(String(projectId));
  if (assignee !== a.id && !manages) throw new AppError(403, 'You can only assign tasks in projects you manage');
  if (!projectId) return null;
  const project = await Project.findById(projectId);
  if (!project || project.status === 'Archived') throw new AppError(400, 'Project is unavailable');
  const team = [String(project.manager), ...project.members.map(String)];
  if (!manages && !team.includes(a.id)) throw new AppError(403, 'You are not on this project');
  if (!team.includes(assignee) && user.role !== 'admin') throw new AppError(400, 'Assignee is not on this project');
  return project;
}

export async function createTask(a: Actor, data: Input) {
  if (!data.title) throw new AppError(400, 'Title is required');
  const assignedTo = data.assignedTo ?? a.id;
  const project = await checkLinks(a, data.project, assignedTo, await managedIds(a));
  const counter = await mongoose.connection.collection<{ _id: string; seq: number }>('counters')
    .findOneAndUpdate({ _id: 'task' }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: 'after' });
  const task = await Task.create({ ...data, assignedTo, createdBy: a.id, taskId: `${project?.key ?? 'TASK'}-${counter!.seq}` });
  await log(task._id, a.id, `created the task with status ${task.status}`);
  await notify([assignedTo], a.id, task._id, `You were assigned ${task.taskId}`);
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
  if (Object.keys(data).some((k) => !allowed.includes(k))) throw new AppError(403, 'You cannot change those fields');
  const project = data.project === undefined ? task.project : data.project;
  const assignee = data.assignedTo === undefined ? task.assignedTo : (data.assignedTo ?? a.id);
  if (String(project) !== String(task.project) || String(assignee) !== String(task.assignedTo))
    await checkLinks(a, project, String(assignee), managed);
  const before = { status: task.status, assignee: String(task.assignedTo) };
  task.set({ ...data, assignedTo: assignee });
  if (!task.isModified()) return;
  await task.save();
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
  await log(task._id, a.id, changes.join(' and ') || 'updated the task');
}

export async function deleteTask(a: Actor, id: string) {
  const managed = await managedIds(a);
  const task = await findTask(a, id, managed);
  if (!editable(a, task, managed).includes('title')) throw new AppError(403, 'You cannot delete this task');
  await task.deleteOne();
  await Promise.all([Comment.deleteMany({ task: id }), Notification.deleteMany({ task: id }),
    ...task.attachments.map((f) => fs.rm(path.join(process.cwd(), 'src', 'uploads', f.file!), { force: true }))]);
  await log(task._id, a.id, `deleted ${task.taskId}`);
}
