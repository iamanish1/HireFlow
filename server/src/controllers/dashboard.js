import { z } from 'zod';
import AuditLog from '../models/AuditLog.js';
import Candidate from '../models/Candidate.js';
import Job from '../models/Job.js';
import { addJobTitles, pipelineCounts } from '../services/candidates.js';
import { send } from '../utils/http.js';
import { pageFields } from '../utils/validation.js';

export async function dashboard(req, res) {
  const [totalJobs, openJobs, stageCounts, recentCandidates, recentActivity] = await Promise.all([
    Job.countDocuments(),
    Job.countDocuments({ status: 'open' }),
    pipelineCounts(),
    Candidate.find().select('name stage jobId createdAt').sort({ createdAt: -1, _id: -1 }).limit(5).lean(),
    req.user.role === 'recruiter'
      ? AuditLog.find().sort({ timestamp: -1, _id: -1 }).limit(5).lean()
      : [],
  ]);
  return send(res, {
    totalJobs, openJobs, totalCandidates: Object.values(stageCounts).reduce((sum, count) => sum + count, 0),
    interviews: stageCounts.interview, hired: stageCounts.hired, stageCounts,
    recentCandidates: await addJobTitles(recentCandidates), recentActivity,
  });
}

export async function auditLogs(req, res) {
  const { page, limit } = z.strictObject(pageFields).parse(req.query);
  const [data, total] = await Promise.all([
    AuditLog.find().sort({ timestamp: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    AuditLog.countDocuments(),
  ]);
  res.json({ success: true, data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
}
