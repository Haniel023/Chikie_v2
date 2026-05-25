import 'reflect-metadata';
import 'dotenv/config';
import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import passport from 'passport';
import webpush from 'web-push';

import { AppDataSource } from './lib/dataSource.js';
import authRouter from './routes/auth.js';
import roomsRouter, { setIo } from './routes/rooms.js';
import messagesRouter from './routes/messages.js';
import usersRouter from './routes/users.js';
import pushRouter from './routes/push.js';
import { registerSocketHandlers } from './sockets/chat.js';

// Parse CLIENT_URL as comma-separated list so multiple origins can be allowed
function getAllowedOrigins(): string | string[] {
  const raw = process.env.CLIENT_URL ?? 'http://localhost:5173';
  const origins = raw.split(',').map((s) => s.trim()).filter(Boolean);
  return origins.length === 1 ? origins[0] : origins;
}

async function main() {
  // ── Connect to Oracle ───────────────────────────────────────────────────────
  await AppDataSource.initialize();
  console.log('✅ Oracle connected');

  // ── Web Push (VAPID) ────────────────────────────────────────────────────────
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    webpush.setVapidDetails(
      `mailto:${process.env.VAPID_EMAIL ?? 'admin@chikie.app'}`,
      process.env.VAPID_PUBLIC_KEY,
      process.env.VAPID_PRIVATE_KEY
    );
    console.log('✅ Web Push configured');
  } else {
    console.warn('⚠️  VAPID keys not set — push notifications disabled');
  }

  const app = express();
  const httpServer = createServer(app);
  const allowedOrigins = getAllowedOrigins();

  const io = new Server(httpServer, {
    cors: { origin: allowedOrigins, credentials: true },
  });

  app.use(cors({ origin: allowedOrigins, credentials: true }));
  app.use(express.json());
  app.use(passport.initialize());

  app.use('/api/auth', authRouter);
  app.use('/api/rooms', roomsRouter);
  app.use('/api/messages', messagesRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/push', pushRouter);

  app.get('/health', (_req, res) => res.json({ ok: true }));

  registerSocketHandlers(io);
  setIo(io);

  const PORT = Number(process.env.PORT ?? 4000);
  httpServer.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
}

main().catch((err) => {
  console.error('❌ Failed to start server:', err);
  process.exit(1);
});
