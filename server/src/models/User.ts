import { Schema, model, InferSchemaType } from 'mongoose';

export const ROLES = ['admin', 'manager', 'member'] as const;
export type Role = (typeof ROLES)[number];

const userSchema = new Schema({
  fullName: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ROLES, default: 'member', index: true },
  department: String,
  designation: String,
  profileImage: String,
  isActive: { type: Boolean, default: true },
  emailVerified: { type: Boolean, default: false },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'approved', index: true },
  manager: { type: Schema.Types.ObjectId, ref: 'User', index: true },
  joiningDate: { type: Date, default: Date.now },
  // Unique + sparse: the database allows only one self-registered first admin
  isFirstAdmin: { type: Boolean, unique: true, sparse: true, select: false },
}, { timestamps: true });

export type UserDoc = InferSchemaType<typeof userSchema>;
export const User = model('User', userSchema);
