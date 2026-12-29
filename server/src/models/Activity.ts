import { Schema, model } from 'mongoose';
const ref = (to: string) => ({ type: Schema.Types.ObjectId, ref: to, required: true, index: true } as const);
export const Comment = model('Comment', new Schema({ task: ref('Task'), author: ref('User'), text: { type: String, required: true } }, { timestamps: true }));
export const ActivityLog = model('ActivityLog', new Schema({ task: ref('Task'), actor: ref('User'), message: { type: String, required: true } }, { timestamps: true }));
const notification = new Schema({
  user: ref('User'), task: ref('Task'), message: { type: String, required: true },
  key: { type: String, required: true }, read: { type: Boolean, default: false },
}, { timestamps: true });
notification.index({ user: 1, key: 1 }, { unique: true });
export const Notification = model('Notification', notification);
