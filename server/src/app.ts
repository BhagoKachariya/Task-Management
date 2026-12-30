import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env';
import { router } from './routes';
import { errorHandler } from './middleware/error';

export const app = express();
app.set('trust proxy', 1);
app.use(helmet(), cors({ origin: env.CLIENT_URL }), express.json({ limit: '100kb' }));
app.use('/api', router);
app.use((_req, res) => { res.status(404).json({ message: 'Route not found' }); });
app.use(errorHandler);
