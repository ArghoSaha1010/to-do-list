import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import { env } from './config/env.js';
import { connectDatabase } from './config/database.js';
import healthRoutes from './routes/health.routes.js';
import authRoutes from './routes/auth.routes.js';
import groupRoutes from './routes/group.routes.js';
import shareRoutes from './routes/share.routes.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';

const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.set('trust proxy', 1);
app.use(cors({ origin(origin, callback) { callback(null, !origin || env.frontendOrigins.includes(origin)); }, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use('/api', (req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });
app.use((req, res, next) => {
  const origin = req.get('origin');
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && origin && !env.frontendOrigins.includes(origin)) {
    return res.status(403).json({ error: { message: 'Request origin is not allowed' } });
  }
  next();
});
app.use('/api', async (req, res, next) => {
  try {
    await connectDatabase();
    next();
  } catch (error) {
    console.error('API database connection failed:', error.name, error.message);
    res.status(503).json({ error: { message: 'The service is temporarily unavailable. Please try again shortly.' } });
  }
});
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: 'draft-7', legacyHeaders: false }));
app.get('/', (req, res) => res.json({ name: 'Shared To-Do API', status: 'ok' }));
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/shares', shareRoutes);
app.use(notFound);
app.use(errorHandler);

export default app;
