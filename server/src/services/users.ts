import { Task } from '../models/Task';
import { Project } from '../models/Project';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { User } from '../models/User';
import { updateUserSchema, approveUserSchema } from '../validators/auth';
import { AppError } from '../utils/AppError';

export async function listUsers(search: string, role: string, page: number) {
  const limit = 10;
  const filter: Record<string, unknown> = {};
  if (search) {
    const re = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ fullName: re }, { email: re }];
  }
  if (role) filter.role = role;
  const [items, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    User.countDocuments(filter),
  ]);
  return { items, total, pages: Math.max(1, Math.ceil(total / limit)) };
}

export async function findUser(id: string) {
  const user = await User.findById(id);
  if (!user) throw new AppError(404, 'Member not found');
  return user;
}

export async function updateUser(id: string, actorId: string, data: z.infer<typeof updateUserSchema>) {
  const user = await findUser(id);
  if (id === actorId && (data.isActive === false || (data.role && data.role !== 'admin')))
    throw new AppError(400, 'You cannot deactivate or demote yourself');
  if (data.manager === '') delete data.manager;
  user.set({ ...data, ...(data.password && { password: await bcrypt.hash(data.password, 12) }) });
  return user.save();
}

export async function approveUser(id: string, actorId: string, data: z.infer<typeof approveUserSchema>) {
  const user = await findUser(id);
  if (user.status !== 'pending') throw new AppError(400, 'Only pending accounts can be approved or rejected');
  if (data.status === 'rejected') {
    user.set({ status: 'rejected', role: 'member', manager: undefined });
    await user.save();
    return user;
  }
  // approved
  const updates: Record<string, unknown> = { status: 'approved', role: data.role ?? 'member' };
  if (data.manager) {
    const mgr = await User.findById(data.manager);
    if (!mgr || !mgr.isActive || mgr.role !== 'manager' && mgr.role !== 'admin')
      throw new AppError(400, 'Manager must be an active manager or admin');
    updates.manager = data.manager;
  }
  user.set(updates);
  return user.save();
}

export async function deleteUser(id: string, actorId: string) {
  if (id === actorId) throw new AppError(400, 'You cannot delete yourself');
  const user = await findUser(id);
  const used = await Promise.all([Task.exists({ $or: [{ assignedTo: id }, { createdBy: id }] }), Project.exists({ $or: [{ manager: id }, { members: id }] })]);
  if (used.some(Boolean)) throw new AppError(409, 'This member has tasks or projects. Deactivate them instead.');
  await user.deleteOne();
}
