import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import { serverConfig, validateEnvironment } from './server/config.ts';
import { initDatabase, isMongoConnected } from './server/db.ts';
import adminAuthRoutes from './server/routes/adminAuth.ts';
import authRoutes from './server/routes/auth.ts';
import bookingRoutes, { adminBookingsRouter } from './server/routes/bookings.ts';
import roomRoutes from './server/routes/rooms.ts';
import {
  isSmtpConfigured,
  isSmtpVerified,
  verifySmtpConnection,
} from './server/services/email.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const envWarnings = validateEnvironment();
  for (const warning of envWarnings) {
    console.warn(`[Config Warning] ${warning}`);
  }

  await initDatabase();
  void verifySmtpConnection();

  console.log(
    `[Config Status] MongoDB: ${isMongoConnected() ? 'connected' : 'memory-preview (optional in dev)'} | Payments: DEMO UPI QR Only (INR · No Real Gateway) | SMTP Email: ${isSmtpConfigured() ? 'configured' : 'disabled (optional)'}`
  );

  const app = express();
  app.set('trust proxy', true);

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      storageMode: isMongoConnected() ? 'mongodb-atlas' : 'memory-preview',
      mongoConfigured: Boolean(serverConfig.mongoUri),
      paymentMode: 'demo-upi-only',
      currency: 'INR',
      smtpConfigured: isSmtpConfigured(),
      smtpVerified: isSmtpVerified(),
      warnings: validateEnvironment(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/admin', adminAuthRoutes);
  app.use('/api/rooms', roomRoutes);
  app.use('/api/bookings', bookingRoutes);
  app.use('/api/admin/bookings', adminBookingsRouter);

  app.use('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (serverConfig.nodeEnv !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(serverConfig.port, '0.0.0.0', () => {
    console.log(`Aurelia Cliffside server running on http://0.0.0.0:${serverConfig.port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
