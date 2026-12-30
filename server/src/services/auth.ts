import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env';
import { checkOtp, sendOtp } from './otp';
import { User, UserDoc } from '../models/User';
import { createUserSchema, loginSchema, registerSchema, signupSchema } from '../validators/auth';
import { AppError } from '../utils/AppError';

export const toPublic = (u: UserDoc & { _id: unknown }) => ({
  id: String(u._id), fullName: u.fullName, email: u.email, role: u.role,
  department: u.department, designation: u.designation, isActive: u.isActive, status: u.status, manager: u.manager ? String(u.manager) : undefined, joiningDate: u.joiningDate,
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
    ...data, password: await bcrypt.hash(data.password, 12), role: 'admin', status: 'approved', isFirstAdmin: true,
  });
  return session(user);
}

export async function signup(data: z.infer<typeof signupSchema>) {
  const existing = await User.findOne({ email: data.email });
  if (existing) throw new AppError(409, 'An account with this email already exists');
  const user = await User.create({
    fullName: data.fullName, email: data.email, password: await bcrypt.hash(data.password, 12),
    role: 'member', status: 'approved', department: data.department ?? undefined, designation: data.designation ?? undefined,
  });
  await sendOtp(user.email);
  return { otpRequired: true, email: user.email, message: 'We sent a code to your email.' };
}

export async function login({ email, password }: z.infer<typeof loginSchema>) {
  const user = await User.findOne({ email }).select('+password');
  if (!user) throw new AppError(401, 'Email or password is incorrect');
  const ok = await bcrypt.compare(password, user.password);
  if (!ok) throw new AppError(401, 'Email or password is incorrect');
  if (!user.isActive) throw new AppError(401, 'Your account is deactivated. Contact an admin.');
  if (user.status === 'rejected') throw new AppError(401, 'Your account was rejected. Contact an admin.');
  // Password is correct: the emailed code is the second step
  await sendOtp(user.email);
  return { otpRequired: true, email: user.email };
}

export async function verifyOtp(email: string, code: string) {
  await checkOtp(email, code);
  const user = await User.findOneAndUpdate({ email }, { emailVerified: true }, { returnDocument: 'after' });
  if (!user || !user.isActive || user.status === 'rejected') throw new AppError(401, 'This account cannot sign in. Contact an admin.');
  return session(user);
}
