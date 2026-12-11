import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { errorHandler, notFound } from './middleware/errors.js';
import healthRouter from './routes/health.js';

export function createApp({ clientOrigin = 'http://localhost:5173' } = {}) {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: clientOrigin }));
  app.use(express.json());
  app.use('/api', healthRouter);
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
