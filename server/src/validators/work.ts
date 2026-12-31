import { z } from 'zod';
import { PRIORITIES, STATUSES } from '../models/Task';

const id = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid ID');
const optId = z.preprocess((v) => v || null, id.nullable());
const date = z.preprocess((v) => v || null, z.coerce.date().nullable());
const hours = z.preprocess((v) => (v === '' ? null : v), z.coerce.number().min(0).nullable());

export const projectSchema = z.object({
  name: z.string().trim().min(2, 'Project name must be at least 2 characters').max(60, 'Project name is too long'),
  key: z
    .string()
    .trim()
    .regex(/^[A-Za-z][A-Za-z0-9]{1,9}$/, 'Use 2 to 10 letters or digits, starting with a letter')
    .transform((value) => value.toUpperCase()),
  description: z.string().trim().max(500, 'Description is too long').default(''),
  status: z.enum(['Planned', 'Active', 'Completed', 'Archived']).default('Active'),
});

export const projectUpdateSchema = z.object({
  name: z.string().trim().min(2, 'Project name must be at least 2 characters').max(60, 'Project name is too long').optional(),
  key: z
    .string()
    .trim()
    .regex(/^[A-Za-z][A-Za-z0-9]{1,9}$/, 'Use 2 to 10 letters or digits, starting with a letter')
    .transform((value) => value.toUpperCase())
    .optional(),
  description: z.string().trim().max(500, 'Description is too long').optional(),
  status: z.enum(['Planned', 'Active', 'Completed', 'Archived']).optional(),
});

// Empty form fields arrive as "" and should clear the stored value.
const emptyToNull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v);

export function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:') && !!url.hostname;
  } catch {
    return false;
  }
}

// Git ref names cannot contain whitespace/control characters, "..", "@{", or certain punctuation.
export function isValidBranchName(value: string) {
  if (value.length > 120) return false;
  if (value.startsWith('/') || value.endsWith('/') || value.startsWith('.') || value.endsWith('.') || value.endsWith('.lock')) return false;
  if (value.includes('..') || value.includes('//') || value.includes('@{') || value === '@') return false;
  return !/[\s~^:?*[\\\x00-\x1f\x7f]/.test(value);
}

const optionalUrl = (label: string) =>
  z.preprocess(
    emptyToNull,
    z
      .string()
      .trim()
      .max(2048, `${label} is too long`)
      .refine(isHttpUrl, `Enter a valid ${label} starting with http:// or https://`)
      .nullable()
      .optional(),
  );

const branchName = z.preprocess(
  emptyToNull,
  z
    .string()
    .trim()
    .max(120, 'Branch name is too long')
    .refine(isValidBranchName, 'Enter a valid Git branch name (no spaces or "..")')
    .nullable()
    .optional(),
);

export const taskSchema = z.object({
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(200, 'Title is too long'),
  description: z.string().max(10000, 'Description is too long'),
  project: optId,
  assignedTo: optId,
  priority: z.enum(PRIORITIES),
  status: z.enum(STATUSES),
  startDate: date,
  dueDate: date,
  estimatedHours: hours,
  actualHours: hours,
  tags: z.array(z.string().max(30)),
  branchName,
  pullRequestUrl: optionalUrl('pull request URL'),
  repositoryUrl: optionalUrl('repository URL'),
}).partial();
