import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { authenticate } from '../middleware/auth.js';
import { authorize } from '../middleware/authorize.js';
import { upload } from '../middleware/upload.js';
import { authRoutes } from './auth.js';
import * as jobs from '../controllers/jobs.js';
import * as candidates from '../controllers/candidates.js';
import * as documents from '../controllers/documents.js';
import * as actions from '../controllers/actions.js';
import { dashboard, auditLogs } from '../controllers/dashboard.js';
import { chat } from '../controllers/chat.js';
import { importCandidates } from '../services/csv.js';
import { objectId } from '../utils/validation.js';
import { HttpError, send } from '../utils/http.js';

const recruiter = authorize('recruiter');
const importBody = z.strictObject({ jobId: objectId });

export function apiRoutes(config, complete) {
  const router = Router();
  const auth = authenticate(config.JWT_SECRET);
  router.use('/auth', authRoutes(config, auth));
  router.use(['/jobs', '/candidates', '/documents', '/chat', '/actions', '/dashboard', '/audit-logs'], auth, (req, _res, next) => {
    if (req.user.role === 'recruiter' && req.user.recruiterApproved === false) {
      throw new HttpError(403, 'Recruiter access is awaiting administrator approval.');
    }
    authorize('recruiter', 'viewer')(req, _res, next);
  });

  router.get('/jobs', jobs.list);
  router.post('/jobs', recruiter, jobs.create);
  router.get('/jobs/:id', jobs.get);
  router.patch('/jobs/:id', recruiter, jobs.update);
  router.delete('/jobs/:id', recruiter, jobs.remove);

  router.get('/candidates', candidates.list);
  router.post('/candidates', recruiter, candidates.create);
  router.post('/candidates/import', recruiter, upload(2 * 1024 * 1024, 1), async (req, res) => {
    const { jobId } = importBody.parse(req.body);
    return send(res, await importCandidates(req.file.buffer, jobId, req.user._id));
  });
  router.get('/candidates/:id', candidates.get);
  router.patch('/candidates/:id', recruiter, candidates.update);
  router.patch('/candidates/:id/stage', recruiter, candidates.stage);
  router.delete('/candidates/:id', recruiter, candidates.remove);

  router.get('/documents', documents.list);
  router.post('/documents', recruiter, upload(5 * 1024 * 1024, 0), documents.create);
  router.get('/documents/:id', documents.get);
  router.delete('/documents/:id', recruiter, documents.remove);

  router.post('/chat', rateLimit({
    windowMs: 60_000, limit: 10, keyGenerator: (req) => String(req.user._id),
    standardHeaders: 'draft-8', legacyHeaders: false,
    message: { success: false, message: 'Too many chat requests. Try again shortly.' },
  }), chat(config, complete));

  router.get('/actions', recruiter, actions.list);
  router.get('/actions/:id', recruiter, actions.get);
  router.post('/actions/:id/approve', recruiter, actions.resolve(true));
  router.post('/actions/:id/reject', recruiter, actions.resolve(false));
  router.get('/dashboard', dashboard);
  router.get('/audit-logs', recruiter, auditLogs);
  return router;
}
