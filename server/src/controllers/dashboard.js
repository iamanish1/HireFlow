import { z } from 'zod';
import AuditLog from '../models/AuditLog.js';
import Candidate from '../models/Candidate.js';
import Job from '../models/Job.js';
import User from '../models/User.js';
import { addJobTitles, pipelineCounts } from '../services/candidates.js';
import { send } from '../utils/http.js';
import { objectId, pageFields } from '../utils/validation.js';

const auditQuery = z.strictObject({
  ...pageFields,
  candidateId: objectId.optional(),
  source: z.enum(['manual', 'ai']).optional(),
});

async function labelActivity(events) {
  if (!events.length) return events;
  const [users, candidates] = await Promise.all([
    User.find({ _id: { $in: events.map(({ userId }) => userId) } }).select('name').lean(),
    Candidate.find({ _id: { $in: events.map(({ candidateId }) => candidateId) } }).select('name').lean(),
  ]);
  const userNames = new Map(users.map(({ _id, name }) => [String(_id), name]));
  const candidateNames = new Map(candidates.map(({ _id, name }) => [String(_id), name]));
  return events.map((event) => ({
    ...event,
    userName: userNames.get(String(event.userId)),
    candidateName: candidateNames.get(String(event.candidateId)),
  }));
}

export async function dashboard(req, res) {
  const [totalJobs, openJobs, stageCounts, recentCandidates, recentActivity] = await Promise.all([
    Job.countDocuments(),
    Job.countDocuments({ status: 'open' }),
    pipelineCounts(),
    Candidate.find().select('name stage jobId createdAt experienceYears noticePeriodDays')
      .sort({ createdAt: -1, _id: -1 }).limit(5).lean(),
    req.user.role === 'recruiter'
      ? AuditLog.find().sort({ timestamp: -1, _id: -1 }).limit(5).lean()
      : [],
  ]);
  const [recent, activity] = await Promise.all([addJobTitles(recentCandidates), labelActivity(recentActivity)]);
  return send(res, {
    totalJobs, openJobs, totalCandidates: Object.values(stageCounts).reduce((sum, count) => sum + count, 0),
    interviews: stageCounts.interview, hired: stageCounts.hired, stageCounts,
    recentCandidates: recent, recentActivity: activity,
  });
}

export async function auditLogs(req, res) {
  const { page, limit, ...filter } = auditQuery.parse(req.query);
  const [data, total] = await Promise.all([
    AuditLog.find(filter).sort({ timestamp: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    AuditLog.countDocuments(filter),
  ]);
  res.json({ success: true, data: await labelActivity(data), pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
}
