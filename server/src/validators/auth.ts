import { z } from 'zod';
import { ROLES } from '../models/User';

const email = z.string().trim().toLowerCase().pipe(z.email());
// bcrypt ignores everything past 72 bytes
const password = z.string().min(8).refine((v) => Buffer.byteLength(v) <= 72, 'Password is too long');

export const registerSchema = z.object({ fullName: z.string().trim().min(2), email, password });
export const loginSchema = z.object({ email, password: z.string().min(1) });
export const signupSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required'),
  email,
  password,
  confirmPassword: z.string().min(1, 'Confirm your password'),
  department: z.string().trim().min(1, 'Department is required'),
  designation: z.string().trim().min(1, 'Designation is required'),
}).refine((d) => d.password === d.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] });
export const updateUserSchema = z.object({
  fullName: z.string().trim().min(2), email, password, role: z.enum(ROLES),
  department: z.string(), designation: z.string(), isActive: z.boolean(),
  manager: z.string().optional(),
  status: z.enum(['pending', 'approved', 'rejected']).optional(),
}).partial();

export const approveUserSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  role: z.enum(ROLES).optional(),
  manager: z.string().optional(),
});

export const createUserSchema = registerSchema.extend({
  role: z.enum(ROLES).default('member'),
  department: z.string().optional(),
  designation: z.string().optional(),
});
