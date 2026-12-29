import { z } from 'zod';
import { ROLES } from '../models/User';

const email = z.string().trim().toLowerCase().pipe(z.email());
// bcrypt ignores everything past 72 bytes
const password = z.string().min(8).refine((v) => Buffer.byteLength(v) <= 72, 'Password is too long');

export const registerSchema = z.object({ fullName: z.string().trim().min(2), email, password });
export const loginSchema = z.object({ email, password: z.string().min(1) });
export const updateUserSchema = z.object({
  fullName: z.string().trim().min(2), email, password, role: z.enum(ROLES),
  department: z.string(), designation: z.string(), isActive: z.boolean(),
}).partial();
export const createUserSchema = registerSchema.extend({
  role: z.enum(ROLES).default('member'),
  department: z.string().optional(),
  designation: z.string().optional(),
});
