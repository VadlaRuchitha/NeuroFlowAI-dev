import cors from 'cors';
import express from 'express';
import healthRoutes from './routes/healthRoutes.js';
import authRoutes from './routes/authRoutes.js';
import workspaceRoutes from './routes/workspaceRoutes.js';
import workspaceDocumentRoutes from './routes/workspaceDocumentRoutes.js';
import workspaceRunRoutes from './routes/workspaceRunRoutes.js';
import runRoutes from './routes/runRoutes.js';
import workspaceChatRoutes from './routes/workspaceChatRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import documentRoutes from './routes/documentRoutes.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { env } from './config/env.js';

export function createApp() {
  const app = express();
  app.use(cors({ origin: env.clientUrl, credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  app.use('/api/health', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/workspaces', workspaceRoutes);
  app.use('/api/workspaces/:workspaceId/documents', workspaceDocumentRoutes);
  app.use('/api/workspaces/:workspaceId/runs', workspaceRunRoutes);
  app.use('/api/workspaces/:workspaceId/chat', workspaceChatRoutes);
  app.use('/api/runs', runRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/documents', documentRoutes);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
