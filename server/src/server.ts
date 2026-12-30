import { Project } from './models/Project';
import { Task } from './models/Task';
import mongoose from 'mongoose';
import { Notification } from './models/Activity';
import { Todo } from './models/Todo';
import { Eod } from './models/Eod';
import { app } from './app';
import { env } from './config/env';
import { User } from './models/User';

mongoose.set('bufferCommands', false);

async function start() {
  try {
    await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10000, socketTimeoutMS: 45000 });
    console.log('MongoDB connected');
  } catch (e) {
    console.error('MongoDB connection failed:', (e as Error).message);
    process.exit(1);
  }
  mongoose.connection.on('error', (e) => console.error('MongoDB error:', e.message));
  mongoose.connection.on('disconnected', () => console.warn('MongoDB disconnected'));
  // Treat accounts created before this feature as approved
  await User.updateMany({ status: { $exists: false } }, { $set: { status: 'approved' } });
  await Promise.all([User.init(), Project.init(), Task.init(), Notification.init(), Todo.init(), Eod.init()]);
  const server = app.listen(env.PORT, () => console.log(`API running on port ${env.PORT}`));
  server.timeout = 30000;
  server.on('error', (e) => { console.error('Server error:', e.message); process.exit(1); });
}
start().catch((e) => { console.error('Startup failed:', e.message); process.exit(1); });
