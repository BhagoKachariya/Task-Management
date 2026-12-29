import 'dotenv/config';
import { z } from 'zod';

export const env = z.object({
  MONGODB_URI: z.string().startsWith('mongodb'),
  JWT_SECRET: z.string().min(32),
  PORT: z.coerce.number().default(5000),
  CLIENT_URL: z.url(),
}).parse(process.env);
