import { Schema, model, InferSchemaType } from 'mongoose';
const id = { type: Schema.Types.ObjectId, ref: 'User' } as const;
const schema = new Schema({
  name: { type: String, required: true },
  key: { type: String, required: true, unique: true, uppercase: true },
  description: String, startDate: Date, endDate: Date,
  manager: { ...id, index: true },
  members: [{ ...id }],
  status: { type: String, enum: ['Planned', 'Active', 'Completed', 'Archived'], default: 'Active' },
}, { timestamps: true });
schema.index({ members: 1 });
export type ProjectDoc = InferSchemaType<typeof schema>;
export const Project = model('Project', schema);
