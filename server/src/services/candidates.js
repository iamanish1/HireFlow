import mongoose from 'mongoose';
import Candidate from '../models/Candidate.js';
import Job from '../models/Job.js';
import AuditLog from '../models/AuditLog.js';
import { stageAction, stages } from '../utils/constants.js';
import { HttpError, requireRecord } from '../utils/http.js';

// Candidate attachment and job deletion both write the job in their transactions.
export async function lockJob(jobId, session, openOnly = false) {
  const result = await Job.updateOne({ _id: jobId, ...(openOnly && { status: 'open' }) }, { $inc: { candidateWriteVersion: 1 } },
    { session, timestamps: false });
  if (!result.matchedCount) throw new HttpError(404, openOnly ? 'This job is no longer open.' : 'Job not found');
}

export function knownNoticeAtMost(days) {
  return { $gte: 0, $lte: days };
}

export async function pipelineCounts(filter = {}) {
  const rows = await Candidate.aggregate([
    { $match: filter },
    { $group: { _id: '$stage', count: { $sum: 1 } } },
  ]);
  const counts = Object.fromEntries(stages.map((stage) => [stage, 0]));
  for (const row of rows) {
    if (Object.hasOwn(counts, row._id)) counts[row._id] = row.count;
  }
  return counts;
}

export async function changeStage(candidate, changes, { session, userId, actionId }) {
  const before = candidate.stage;
  if (changes.email && changes.email !== candidate.email) candidate.accountId = undefined;
  candidate.set(changes);
  if (candidate.isModified()) await candidate.save({ session });
  if (before !== candidate.stage) {
    await AuditLog.create([{
      actionId, userId, candidateId: candidate._id, actionType: stageAction,
      before: { stage: before }, after: { stage: candidate.stage },
      source: actionId ? 'ai' : 'manual',
    }], { session });
  }
  return candidate;
}

export function createCandidate(fields, userId, { openOnly = false } = {}) {
  return mongoose.connection.transaction(async (session) => {
    await lockJob(fields.jobId, session, openOnly);
    const [candidate] = await Candidate.create([{ ...fields, createdBy: userId }], { session });
    return candidate;
  });
}

export function updateCandidate(id, fields, userId) {
  return mongoose.connection.transaction(async (session) => {
    const candidate = requireRecord(await Candidate.findById(id).session(session), 'Candidate');
    if (fields.jobId && fields.jobId !== String(candidate.jobId)) await lockJob(fields.jobId, session);
    return changeStage(candidate, fields, { session, userId });
  });
}

export async function addJobTitles(candidates) {
  const ids = [...new Set(candidates.map(({ jobId }) => String(jobId)))];
  const jobs = await Job.find({ _id: { $in: ids } }).select('title').lean();
  const titles = new Map(jobs.map(({ _id, title }) => [String(_id), title]));
  return candidates.map((candidate) => ({
    ...candidate, jobTitle: titles.get(String(candidate.jobId)) ?? null,
  }));
}
