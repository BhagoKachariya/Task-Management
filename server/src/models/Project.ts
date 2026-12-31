import { Schema, model, InferSchemaType } from 'mongoose';
const id = { type: Schema.Types.ObjectId, ref: 'User' } as const;
const schema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  key: { type: String, required: true, uppercase: true, trim: true },
  description: { type: String, default: '' },
  startDate: Date, endDate: Date,
  manager: { ...id, index: true },
  members: [{ ...id }],
  status: { type: String, enum: ['Planned', 'Active', 'Completed', 'Archived'], default: 'Active' },
}, { timestamps: true });
schema.index({ members: 1 });
// Multiple personal workspaces can each use the same project key.
schema.index({ manager: 1, key: 1 }, { unique: true });
export type ProjectDoc = InferSchemaType<typeof schema>;
export const Project = model('Project', schema);
