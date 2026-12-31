import { myDay, sendMyDay, aiDay } from '../controllers/myday';
import * as rp from '../controllers/reports';
import * as x from '../controllers/collab';
import * as w from '../controllers/work';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import * as c from '../controllers/auth';
import * as d from '../controllers/dashboard';
import { protect } from '../middleware/auth';

export const router = Router();
const limiter = rateLimit({ windowMs: 15 * 60_000, limit: 20 });
const authLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 10 });

router.post('/auth/register', limiter, c.register);
router.post('/auth/login', authLimiter, c.login);
router.post('/auth/signup', authLimiter, c.signup);
router.get('/auth/me', protect, c.me);

router.get('/dashboard/stats', protect, d.stats);
router.get('/dashboard/overview', protect, rp.overview);
router.get('/dashboard/activity', protect, x.recentActivity);

router.get('/my-day', protect, myDay);
router.post('/my-day/send', protect, sendMyDay);
router.post('/my-day/ai', protect, rateLimit({ windowMs: 60_000, limit: 15 }), aiDay);

router.route('/projects').all(protect).get(w.listProjects).post(w.createProject);
router.route('/projects/:id').all(protect).put(w.updateProject).delete(w.removeProject);

router.route('/tasks').all(protect).get(w.listTasks).post(w.createTask);
router.patch('/tasks/:id/status', protect, w.setStatus);
router.route('/tasks/:id').all(protect).put(w.updateTask).delete(w.removeTask);
router.route('/tasks/:id/comments').all(protect, x.loadTask).get(x.listComments).post(x.addComment);
router.get('/tasks/:id/details', protect, x.loadTask, x.details);
router.post('/tasks/:id/attachments', protect, x.loadTask, x.upload, x.addAttachment);
router.get('/tasks/:id/attachments/:fileId', protect, x.loadTask, x.download);

router.get('/notifications', protect, x.listNotifications);
router.patch('/notifications/:id/read', protect, x.readNotification);
