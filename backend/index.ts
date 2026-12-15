/**
 * Backend entry point.
 *
 * Startup: crashes immediately if JWT_SECRET, JWT_REFRESH_SECRET, JWT_SUBSCRIBER_SECRET or
 * PROJECTS_REFRESH_SECRET are missing or shorter than 32 chars — misconfigured deploys fail fast
 * rather than silently. JWT_SUBSCRIBER_SECRET must differ from JWT_SECRET: subscriber
 * (Google OAuth) tokens and admin tokens are deliberately signed with different secrets so
 * one can never be replayed as the other.
 *
 * Route layout:
 *   GET  /api/health          — DB connectivity probe
 *   GET  /api/*               — public content (no auth); /api/projects comes from the
 *                               otnielcodes.com catalog, not the database
 *   POST /api/hooks/*         — machine hooks, Bearer PROJECTS_REFRESH_SECRET (rate-limited)
 *   POST /api/auth/*          — login / refresh / logout (rate-limited)
 *        /api/admin/*         — JWT-protected CRUD + uploads
 *        /api/subscriptions/*, /api/push/* — Google subscriber (cookie)
 *   GET  /uploads/*           — static uploaded files
 */
import dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.resolve(__dirname, '../.env') });

import express, { Request, Response } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import fs from 'fs';
import { prisma } from '@monorepo/database';
import { HealthStatus } from '@monorepo/shared';
import contentRouter from './routes/content';
import authRouter from './routes/auth';
import chroniclesRouter from './routes/chronicles';
import subscriberAuthRouter from './routes/subscriber-auth';
import subscriptionsRouter from './routes/subscriptions';
import pushRouter from './routes/push';
import adminRouter from './routes/admin';
import hooksRouter from './routes/hooks';
import { errorHandler } from './middleware/error-handler';

// ─── Startup validation ───────────────────────────────────────────────────────
const required = ['JWT_SECRET', 'JWT_REFRESH_SECRET', 'JWT_SUBSCRIBER_SECRET', 'PROJECTS_REFRESH_SECRET'];
for (const key of required) {
  if (!process.env[key] || process.env[key]!.length < 32) {
    throw new Error(`Missing or too short env var: ${key} (min 32 chars)`);
  }
}
if (process.env.JWT_SECRET === process.env.JWT_SUBSCRIBER_SECRET) {
  throw new Error('JWT_SUBSCRIBER_SECRET must differ from JWT_SECRET — a subscriber token would be valid as an admin token otherwise.');
}
if (['JWT_SECRET', 'JWT_REFRESH_SECRET', 'JWT_SUBSCRIBER_SECRET'].some((k) => process.env[k] === process.env.PROJECTS_REFRESH_SECRET)) {
  throw new Error('PROJECTS_REFRESH_SECRET must not reuse a JWT secret — it is sent from another repo\'s CI.');
}

const app = express();
const port = process.env.PORT || 3000;

// Trust nginx (first hop) so req.secure reflects the real X-Forwarded-Proto,
// not just whether Express itself is terminating TLS.
app.set('trust proxy', 1);

const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',')
  : ['http://localhost:4200', 'http://localhost:80'];

app.disable('x-powered-by');
app.use(cors({ origin: allowedOrigins, credentials: true }));
// Admin routes (JWT-protected) carry long passage text; everything public stays at 10kb.
// body-parser marks the request as parsed, so the global parser below skips it.
app.use('/api/admin', express.json({ limit: '200kb' }));
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

// Subscriber-auth (Google OAuth + /subscriber/me polling) is unauthenticated
// and was previously unthrottled. More generous than the admin limiter since
// legit subscribers poll /subscriber/me, but still bounds anonymous abuse.
const subscriberLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { message: 'Too many requests, please try again later.' },
});

// The refresh hook is called once per otnielcodes.com deploy; anything more is noise or guessing.
const hooksLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { message: 'Too many requests, please try again later.' },
});

app.get('/api/health', async (_req: Request, res: Response) => {
  let dbStatus = 'disconnected';
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbStatus = 'connected';
  } catch (error) {
    dbStatus = 'error';
    console.error('DB Connection Error:', error);
  }

  const response: HealthStatus = {
    status: 'ok',
    message: 'Backend is running',
    database: dbStatus,
    timestamp: new Date().toISOString(),
  };
  res.json(response);
});

const uploadsDir = process.env.UPLOADS_DIR ?? './uploads';
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
app.use('/uploads', express.static(path.resolve(uploadsDir)));

app.use('/api', contentRouter);
app.use('/api', chroniclesRouter);
app.use('/api/auth', subscriberLimiter, subscriberAuthRouter);
app.use('/api/auth', authRouter);
app.use('/api/subscriptions', subscriberLimiter, subscriptionsRouter);
app.use('/api/push', subscriberLimiter, pushRouter);
app.use('/api/admin', adminRouter);
app.use('/api/hooks', hooksLimiter, hooksRouter);

// ─── Global error handler ─────────────────────────────────────────────────────
app.use(errorHandler);

app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});
