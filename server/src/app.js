import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { extname, join } from 'node:path';
import { configureGroq } from './config/groq.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { apiRoutes } from './routes/api.js';
import healthRouter from './routes/health.js';

export function createApp({ clientOrigin = 'http://localhost:5173', config = {}, clientDirectory, complete = configureGroq(config) } = {}) {
  const app = express();
  app.disable('x-powered-by');
  if (config.TRUST_PROXY_HOPS) app.set('trust proxy', config.TRUST_PROXY_HOPS);
  app.use(helmet());
  app.use(cors({ origin: clientOrigin }));
  app.use(express.json({ limit: '32kb' }));
  app.use('/api', healthRouter);
  app.use('/api', apiRoutes(config, complete));
  app.use('/api', notFound);
  if (clientDirectory) {
    app.use(express.static(clientDirectory, { index: false, redirect: false }));
    app.get('/{*path}', (req, res, next) => {
      if (extname(req.path) || !req.accepts('html')) return next();
      res.set('Cache-Control', 'no-cache');
      res.sendFile(join(clientDirectory, 'index.html'));
    });
  }
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
