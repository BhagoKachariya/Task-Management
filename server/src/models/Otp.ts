import { Schema, model } from 'mongoose';
const schema = new Schema({
  email: { type: String, required: true, unique: true },
  hash: { type: String, required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
  attempts: { type: Number, default: 0 },
});
export const Otp = model('Otp', schema);
