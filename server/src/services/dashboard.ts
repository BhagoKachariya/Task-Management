import mongoose from 'mongoose';
import { User } from '../models/User';

// Project and task models arrive in Phase 3; until then read the collections directly
export async function getStats(userId: mongoose.Types.ObjectId, isAdmin: boolean) {
  const projects = mongoose.connection.collection('projects');
  const tasks = mongoose.connection.collection('tasks');
  const mine = isAdmin ? {} : { assignedTo: userId };
  const count = (extra: object = {}) => tasks.countDocuments({ ...mine, ...extra });
  const [totalProjects, members, total, completed, inProgress, overdue] = await Promise.all([
    projects.countDocuments(isAdmin ? {} : { members: userId }),
    isAdmin ? User.countDocuments() : null,
    count(),
    count({ status: 'Completed' }),
    count({ status: 'In Progress' }),
    count({ status: { $ne: 'Completed' }, dueDate: { $lt: new Date(new Date().toISOString().slice(0, 10)) } }),
  ]);
  return {
    'Total projects': totalProjects,
    ...(members !== null && { 'Team members': members }),
    'Total tasks': total, Completed: completed, Pending: total - completed,
    'In progress': inProgress, Overdue: overdue,
  };
}
