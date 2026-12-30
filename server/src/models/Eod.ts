import { Schema, model } from 'mongoose';
const ref = (to: string) => ({ type: Schema.Types.ObjectId, ref: to, required: true, index: true } as const);

const eodPoint = new Schema({
  type: { type: String, enum: ['completed', 'status-change', 'comment'], required: true },
  taskId: { type: String, required: true },
  title: { type: String, required: true },
  detail: String,
}, { _id: false });

const eodSchema = new Schema({
  user: ref('User'),
  date: { type: Date, required: true, index: true },
  points: [eodPoint],
  pendingItems: [{ type: String }],
  blockers: [{ type: String }],
  sentAt: Date,
  sentTo: { ...ref('User'), required: false },
}, { timestamps: true });
eodSchema.index({ user: 1, date: 1 }, { unique: true });
export const Eod = model('Eod', eodSchema);
