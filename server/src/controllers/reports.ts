import { RequestHandler } from 'express';
import { Task, STATUSES, PRIORITIES } from '../models/Task';
import { Project } from '../models/Project';
import { User } from '../models/User';
import { managedIds, startOfToday, visible, Actor } from '../services/tasks';

// Computed in memory: fine for a team-sized data set
async function load(actor: Actor) {
  const tasks = await Task.find(visible(actor, await managedIds(actor))).sort('-createdAt')
    .select('taskId title status priority dueDate assignedTo project').lean();
  return tasks.map((t) => ({ ...t, overdue: t.status !== 'Completed' && !!t.dueDate && t.dueDate < startOfToday() }));
}

export const overview: RequestHandler = async (_req, res) => {
  const a: Actor = res.locals.user;
  const tasks = await load(a);
  const projects = await Project.find(a.role === 'admin' ? {} : { $or: [{ manager: a.id }, { members: a.id }] });
  const short = (t: (typeof tasks)[number]) => ({ id: String(t._id), taskId: t.taskId, title: t.title, dueDate: t.dueDate });
  res.json({
    byStatus: STATUSES.map((name) => ({ name, value: tasks.filter((t) => t.status === name).length })),
    byPriority: PRIORITIES.map((name) => ({ name, value: tasks.filter((t) => t.priority === name).length })),
    upcoming: tasks.filter((t) => t.status !== 'Completed' && t.dueDate && t.dueDate >= startOfToday())
      .sort((x, y) => +x.dueDate! - +y.dueDate!).slice(0, 5).map(short),
    recent: tasks.slice(0, 5).map(short),
    // Project progress counts every task in the project, not only the ones this user can see
    projects: await Promise.all(projects.map(async (p) => {
      const [total, done] = await Promise.all([Task.countDocuments({ project: p._id }), Task.countDocuments({ project: p._id, status: 'Completed' })]);
      return { id: p.id, name: p.name, progress: total ? Math.round((done / total) * 100) : 0 };
    })),
  });
};

export const memberStats: RequestHandler = async (_req, res) => {
  const a: Actor = res.locals.user;
  const tasks = await load(a);
  const ids = a.role === 'member' ? [a.id] : [...new Set(tasks.map((t) => String(t.assignedTo)))];
  const users = await User.find({ _id: { $in: ids } });
  res.json(users.map((u) => {
    const mine = tasks.filter((t) => String(t.assignedTo) === u.id);
    const completed = mine.filter((t) => t.status === 'Completed').length;
    return { id: u.id, name: u.fullName, total: mine.length, completed, pending: mine.length - completed,
      overdue: mine.filter((t) => t.overdue).length, rate: mine.length ? Math.round((completed / mine.length) * 100) : 0 };
  }));
};
