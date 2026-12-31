import { Schema, model } from 'mongoose';

export const STATUSES = ['To Do', 'In Progress', 'In Review', 'Completed'] as const;
export const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'] as const;

const user = { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true } as const;

const schema = new Schema(
  {
    taskId: { type: String, required: true, unique: true },
    // Length/format rules for new input live in the Zod validator. The schema stays
    // permissive so legacy tasks (for example very long titles) can still be updated.
    title: { type: String, required: true },
    description: { type: String, default: '' },
    project: { type: Schema.Types.ObjectId, ref: 'Project', index: true },
    createdBy: user,
    assignedTo: user,
    priority: { type: String, enum: PRIORITIES, default: 'Medium' },
    status: { type: String, enum: STATUSES, default: 'To Do', index: true },
    startDate: Date,
    dueDate: { type: Date, index: true },
    estimatedHours: Number,
    actualHours: Number,
    tags: [String],
    branchName: { type: String, trim: true, maxlength: 120 },
    pullRequestUrl: { type: String, trim: true, maxlength: 2048 },
    repositoryUrl: { type: String, trim: true, maxlength: 2048 },
    attachments: [{ name: String, file: String }],
  },
  { timestamps: true },
);

export const Task = model('Task', schema);
