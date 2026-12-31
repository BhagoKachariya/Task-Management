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

async function connect(attempts = 6, delayMs = 2500) {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10000, socketTimeoutMS: 45000 });
      console.log('MongoDB connected');
      return;
    } catch (e) {
      console.error(`MongoDB connection failed (attempt ${attempt}/${attempts}):`, (e as Error).message);
      if (attempt < attempts) await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  process.exit(1);
}

async function start() {
  await connect();
  mongoose.connection.on('error', (e) => console.error('MongoDB error:', e.message));
  mongoose.connection.on('disconnected', () => console.warn('MongoDB disconnected'));
  // Treat accounts created before this feature as approved
  await User.updateMany({ status: { $exists: false } }, { $set: { status: 'approved' } });
  // Keep existing tasks when the status/priority vocabulary was simplified
  await Task.collection.updateMany({ status: { $in: ['Backlog', 'On Hold'] } }, { $set: { status: 'To Do' } });
  await Task.collection.updateMany({ status: { $in: ['Testing', 'Review'] } }, { $set: { status: 'In Review' } });
  await Task.collection.updateMany({ priority: 'Critical' }, { $set: { priority: 'Urgent' } });
  await Promise.all([User.init(), Task.init(), Notification.init(), Todo.init(), Eod.init()]);
  // Project key uniqueness moved from global to per-owner; syncIndexes drops the old key_1 index.
  try {
    await Project.syncIndexes();
  } catch (e) {
    console.error('Project index sync failed:', (e as Error).message);
  }
  const server = app.listen(env.PORT, () => console.log(`API running on port ${env.PORT}`));
  server.timeout = 30000;
  server.on('error', (e) => { console.error('Server error:', e.message); process.exit(1); });
}
start().catch((e) => { console.error('Startup failed:', e.message); process.exit(1); });
