import { Project } from './models/Project';
import { Task } from './models/Task';
import mongoose from 'mongoose';
import { Notification } from './models/Activity';
import { Todo } from './models/Todo';
import { Eod } from './models/Eod';
import { app } from './app';
import { env } from './config/env';
import { User } from './models/User';

async function start() {
  await mongoose.connect(env.MONGODB_URI);
  // Treat accounts created before this feature as approved
  await User.updateMany({ status: { $exists: false } }, { $set: { status: 'approved' } });
  await Promise.all([User.init(), Project.init(), Task.init(), Notification.init(), Todo.init(), Eod.init()]);
  app.listen(env.PORT, (error) => {
    if (error) throw error;
    console.log(`API running on port ${env.PORT}`);
  });
}
start().catch((e) => { console.error('Startup failed:', e.message); process.exit(1); });
