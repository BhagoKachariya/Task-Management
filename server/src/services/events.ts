import { Types } from 'mongoose';
import { randomUUID } from 'crypto';
import { ActivityLog, Notification } from '../models/Activity';

export const log = (task: Types.ObjectId, actor: string, message: string) => ActivityLog.create({ task, actor, message });

export async function notify(users: unknown[], actor: string, task: Types.ObjectId, message: string) {
  const targets = [...new Set(users.map(String))].filter((u) => u !== actor);
  await Notification.insertMany(targets.map((user) => ({ user, task, message, key: randomUUID() })));
}
