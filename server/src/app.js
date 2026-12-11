import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { configureGroq } from './config/groq.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { apiRoutes } from './routes/api.js';
import healthRouter from './routes/health.js';

export function createApp({ clientOrigin = 'http://localhost:5173', config = {}, complete = configureGroq(config) } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: clientOrigin }));
  app.use(express.json({ limit: '32kb' }));
  app.use('/api', healthRouter);
  app.use('/api', apiRoutes(config, complete));
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
