import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import fs from 'fs';
import { config } from './config/env.js';
import authRoutes from './routes/auth.js';
import listingRoutes from './routes/listings.js';
import favouriteRoutes from './routes/favourites.js';
import enquiryRoutes from './routes/enquiries.js';
import reportRoutes from './routes/reports.js';
import verificationRoutes from './routes/verification.js';
import adminRoutes from './routes/admin.js';
import aiRoutes from './routes/ai.js';
import contactRoutes from './routes/contact.js';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'", 'https:'],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
    })
  );
  app.use(
    cors({
      origin: config.clientUrl,
      credentials: false
    })
  );
  app.use(express.json({ limit: '1mb' }));

  // Serve only public room photos (uploaded). Private verification docs are NEVER served statically.
  app.use('/uploads', express.static(path.resolve(config.uploadsDir)));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'Roomora API',
      storageMode: config.storageMode,
      aiConfigured: Boolean(config.ai.provider && config.ai.apiKey),
      mapsEnabled: config.maps.enableApproxMaps
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/listings', listingRoutes);
  app.use('/api/favourites', favouriteRoutes);
  app.use('/api/enquiries', enquiryRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/verification', verificationRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/contact', contactRoutes);

  // Production single-service hosting: serve the built React app when present.
  // (Local development uses the Vite dev server instead; dist/ simply won't exist.)
  const clientDist = path.resolve(config.uploadsDir, '../../client/dist');
  const indexHtml = path.join(clientDist, 'index.html');
  if (fs.existsSync(indexHtml)) {
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
      res.sendFile(indexHtml);
    });
  }

  app.use((err, _req, res, _next) => {
    console.error('Unhandled API error:', err);
    res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
  });

  return app;
}
