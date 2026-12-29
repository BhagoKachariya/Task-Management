import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env';
import { User, UserDoc } from '../models/User';
import { createUserSchema, loginSchema, registerSchema } from '../validators/auth';
import { AppError } from '../utils/AppError';

export const toPublic = (u: UserDoc & { _id: unknown }) => ({
  id: String(u._id), fullName: u.fullName, email: u.email, role: u.role,
  department: u.department, designation: u.designation, isActive: u.isActive, joiningDate: u.joiningDate,
});

const session = (u: UserDoc & { _id: unknown }) => ({
  token: jwt.sign({ sub: String(u._id) }, env.JWT_SECRET, { expiresIn: '1d' }),
  user: toPublic(u),
});

export async function createUser(data: z.infer<typeof createUserSchema>) {
  return User.create({ ...data, password: await bcrypt.hash(data.password, 12) });
}

export async function registerFirstAdmin(data: z.infer<typeof registerSchema>) {
  if (await User.exists({})) throw new AppError(403, 'Registration is closed. Ask your admin for an account.');
  const user = await User.create({
    ...data, password: await bcrypt.hash(data.password, 12), role: 'admin', isFirstAdmin: true,
  });
  return session(user);
}

export async function login({ email, password }: z.infer<typeof loginSchema>) {
  const user = await User.findOne({ email }).select('+password');
  const ok = user && (await bcrypt.compare(password, user.password));
  if (!user || !ok || !user.isActive) throw new AppError(401, 'Email or password is incorrect');
  return session(user);
}
