import { Schema, model } from 'mongoose';
const ref = (to: string) => ({ type: Schema.Types.ObjectId, ref: to, required: true, index: true } as const);

const todoPoint = new Schema({
  taskId: { type: String, required: true },
  title: { type: String, required: true },
  priority: { type: String, required: true },
  dueDate: Date,
  done: { type: Boolean, default: false },
}, { _id: false });

const todoSchema = new Schema({
  user: ref('User'),
  date: { type: Date, required: true, index: true },
  points: [todoPoint],
  sentAt: Date,
  sentTo: { ...ref('User'), required: false },
}, { timestamps: true });
todoSchema.index({ user: 1, date: 1 }, { unique: true });
export const Todo = model('Todo', todoSchema);
