import { Schema, model } from 'mongoose';
export const STATUSES = ['Backlog', 'To Do', 'In Progress', 'In Review', 'Testing', 'Completed', 'On Hold'] as const;
export const PRIORITIES = ['Low', 'Medium', 'High', 'Critical'] as const;
const user = { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true } as const;
const schema = new Schema({
  taskId: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  description: String,
  project: { type: Schema.Types.ObjectId, ref: 'Project', index: true },
  createdBy: user, assignedTo: user,
  priority: { type: String, enum: PRIORITIES, default: 'Medium' },
  status: { type: String, enum: STATUSES, default: 'To Do', index: true },
  startDate: Date, dueDate: { type: Date, index: true },
  estimatedHours: Number, actualHours: Number, tags: [String],
  attachments: [{ name: String, file: String }],
}, { timestamps: true });
export const Task = model('Task', schema);
