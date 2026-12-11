import { ServiceError } from '../api.js';
import { demoAccounts, makeFixtures } from './fixtures.js';
import { getSession } from '../session.js';

const key = 'hireflow.demo.database.v1';
const version = 1;

export function readDatabase() {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.version === version) return saved.data;
  } catch {
    // Discard invalid demo data and restore example records.
  }
  const data = makeFixtures();
  localStorage.setItem(key, JSON.stringify({ version, data }));
  return data;
}

export function writeDatabase(update) {
  const data = readDatabase();
  const result = update(data);
  localStorage.setItem(key, JSON.stringify({ version, data }));
  return result;
}

export function fail(status, message) { throw new ServiceError(status, message); }
export function userForRequest(recruiterOnly = false) {
  const user = demoAccounts.find(({ id }) => id === getSession()?.user?.id);
  if (!user) fail(401, 'Sign in to continue.');
  if (recruiterOnly && user.role !== 'recruiter') fail(403, 'Recruiter permission is required.');
  return user;
}
export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) => byte.toString(16).padStart(2, '0')).join('');
export const now = () => new Date().toISOString();
export const success = (data) => ({ success: true, data });
export const contains = (query, ...values) => values.some((value) => (value ?? '').toLowerCase().includes(query.trim().toLowerCase()));
export const newest = (rows, field = 'createdAt') => [...rows].sort((a, b) => b[field].localeCompare(a[field]));
export function find(rows, id, kind) {
  const data = rows.find((record) => (record._id ?? record.id) === id);
  if (!data) fail(404, kind + ' not found.');
  return data;
}
export function pageOf(rows, { page = 1, limit = 20 } = {}) {
  const first = (page - 1) * limit;
  return { ...success(rows.slice(first, first + limit)), pagination: {
    page, limit, total: rows.length, totalPages: Math.ceil(rows.length / limit),
  } };
}
export function decorate(db, { _version, ...candidate }) {
  return { ...candidate, jobTitle: db.jobs.find(({ _id }) => _id === candidate.jobId)?.title ?? null };
}
export function auditStage(db, user, candidate, priorStage, actionId) {
  if (candidate.stage === priorStage) return;
  db.audit.push({
    _id: newId(), userId: user.id, userName: user.name, candidateId: candidate._id, candidateName: candidate.name,
    actionType: 'update_candidate_stage', before: { stage: priorStage }, after: { stage: candidate.stage },
    source: actionId ? 'ai' : 'manual', ...(actionId && { actionId }), timestamp: now(),
  });
}
