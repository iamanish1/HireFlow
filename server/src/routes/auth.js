import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { apply, login, me, myApplications, openJobs, register, signupOptions } from '../controllers/auth.js';
import { authorize } from '../middleware/authorize.js';

export function authRoutes(config, authenticate) {
  const router = Router();
  router.get('/signup-options', signupOptions(config));
  router.post('/login', rateLimit({
    windowMs: 15 * 60_000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { success: false, message: 'Too many login attempts. Try again later.' },
  }), login(config));
  router.post('/register', rateLimit({
    windowMs: 15 * 60_000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { success: false, message: 'Too many account setup attempts. Try again later.' },
  }), register(config));
  router.get('/me', authenticate, me);
  router.get('/applications', authenticate, myApplications);
  router.get('/open-jobs', authenticate, authorize('candidate'), openJobs);
  router.post('/applications', authenticate, authorize('candidate'), apply);
  return router;
}
