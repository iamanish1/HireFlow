import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { login, me } from '../controllers/auth.js';

export function authRoutes(config, authenticate) {
  const router = Router();
  router.post('/login', rateLimit({
    windowMs: 15 * 60_000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { success: false, message: 'Too many login attempts. Try again later.' },
  }), login(config));
  router.get('/me', authenticate, me);
  return router;
}
