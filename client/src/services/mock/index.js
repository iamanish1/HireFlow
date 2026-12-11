import { loginSchema, candidateDefaults, candidateSchema, jobDefaults, jobSchema } from '../../utils/forms.js';
import { stages } from '../../utils/recruitment.js';
import { saveSession } from '../session.js';
import { demoAccounts, demoPassword } from './fixtures.js';
import { auditStage, contains, decorate, fail, find, newId, newest, now, pageOf, readDatabase,
  success, userForRequest, writeDatabase } from './database.js';
import { parseImport } from './csv.js';
import { decideAction, publicAction, simulateChat } from './assistant.js';

export const getDemoAccounts = () => demoAccounts.map(({ email, role }) => ({ email, role, password: demoPassword }));
const wait = (ms = 145) => new Promise((resolve) => setTimeout(resolve, ms));

function query(run, recruiter = false) {
  return async (...args) => {
    await wait();
    return run(readDatabase(), userForRequest(recruiter), ...args);
  };
}
function mutate(run) {
  return async (...args) => {
    await wait();
    const user = userForRequest(true);
    const result = writeDatabase((db) => run(db, user, ...args));
    if (result.error) fail(...result.error);
    return success(result);
  };
}
function validated(schema, input) {
  const result = schema.safeParse(input);
  if (!result.success) fail(400, result.error.issues[0].message);
  return result.data;
}
function candidateRecord(db, user, input, existing) {
  const data = validated(candidateSchema, { ...candidateDefaults, ...existing, ...input });
  find(db.jobs, data.jobId, 'Job');
  if (db.candidates.some((candidate) => candidate._id !== existing?._id && candidate.jobId === data.jobId && candidate.email === data.email)) {
    fail(409, 'This candidate already has an application for the selected job.');
  }
  if (!existing) {
    const record = { ...data, _id: newId(), _version: 0, createdBy: user.id, createdAt: now(), updatedAt: now() };
    db.candidates.push(record);
    return decorate(db, record);
  }
  const prior = existing.stage;
  Object.assign(existing, data, { updatedAt: now(), _version: existing._version + 1 });
  auditStage(db, user, existing, prior);
  return decorate(db, existing);
}

export const mock = {
  async login(credentials) {
    await wait();
    const input = validated(loginSchema, credentials);
    const user = demoAccounts.find(({ email }) => email === input.email && input.password === demoPassword);
    if (!user) fail(401, 'Invalid email or password.');
    return { success: true, token: 'demo-session', user };
  },
  getMe: query((_db, user) => success(user)),
  logout: async () => saveSession(null),

  getJobs: query((db, _user, filters = {}) => pageOf(newest(db.jobs.filter((job) =>
    (!filters.search || contains(filters.search, job.title, job.department)) && (!filters.status || filters.status === job.status))), filters)),
  getJob: query((db, _user, id) => success(find(db.jobs, id, 'Job'))),
  createJob: mutate((db, user, input) => {
    const record = { ...validated(jobSchema, { ...jobDefaults, ...input }), _id: newId(), createdBy: user.id,
      createdAt: now(), updatedAt: now() };
    db.jobs.push(record);
    return record;
  }),
  updateJob: mutate((db, _user, id, input) => {
    const job = find(db.jobs, id, 'Job');
    return Object.assign(job, validated(jobSchema, { ...job, ...input }), { updatedAt: now() });
  }),
  deleteJob: mutate((db, _user, id) => {
    find(db.jobs, id, 'Job');
    if (db.candidates.some(({ jobId }) => jobId === id)) fail(409, 'This job still has associated candidates.');
    db.jobs = db.jobs.filter(({ _id }) => _id !== id);
    return { id };
  }),
  getCandidates: query((db, _user, filters = {}) => pageOf(newest(db.candidates.filter((candidate) =>
    (!filters.search || contains(filters.search, candidate.name, candidate.email)) &&
    (!filters.jobId || candidate.jobId === filters.jobId) &&
    (!filters.stage || candidate.stage === filters.stage) &&
    (!filters.skills || filters.skills.split(',').every((part) => candidate.skills.includes(part.trim().toLowerCase()))) &&
    (filters.maxNoticePeriodDays === undefined || filters.maxNoticePeriodDays === '' ||
      (candidate.noticePeriodDays != null && candidate.noticePeriodDays <= Number(filters.maxNoticePeriodDays)))))
    .map((candidate) => decorate(db, candidate)), filters)),
  getCandidate: query((db, _user, id) => success(decorate(db, find(db.candidates, id, 'Candidate')))),
  createCandidate: mutate((db, user, input) => candidateRecord(db, user, input)),
  updateCandidate: mutate((db, user, id, input) => candidateRecord(db, user, input, find(db.candidates, id, 'Candidate'))),
  updateCandidateStage: mutate((db, user, id, stage) => candidateRecord(db, user, { stage }, find(db.candidates, id, 'Candidate'))),
  deleteCandidate: mutate((db, _user, id) => {
    find(db.candidates, id, 'Candidate');
    db.candidates = db.candidates.filter(({ _id }) => _id !== id);
    return { id };
  }),
  async importCandidates(file, jobId) {
    const user = userForRequest(true);
    if (!file?.size || !/\.csv$/i.test(file.name)) fail(400, 'Choose a non-empty CSV file.');
    if (file.size > 2097152) fail(413, 'CSV exceeds 2 MB.');
    let source;
    try { source = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()); }
    catch { fail(400, 'CSV must be UTF-8 text.'); }
    const rows = parseImport(source, jobId);
    await wait();
    const report = writeDatabase((db) => {
      find(db.jobs, jobId, 'Job');
      const results = { totalRows: rows.length, imported: 0, duplicates: 0, invalid: 0, normalizedRows: 0, errors: [] };
      const emails = new Set(db.candidates.filter((candidate) => candidate.jobId === jobId).map(({ email }) => email));
      for (const { row, data, normalized, reason } of rows) {
        if (reason) {
          results.invalid++;
          results.errors.push({ row, reason });
        } else if (emails.has(data.email)) {
          results.duplicates++;
          results.errors.push({ row, reason: 'Duplicate application' });
        } else {
          candidateRecord(db, user, data);
          emails.add(data.email);
          results.imported++;
          if (normalized) results.normalizedRows++;
        }
      }
      return results;
    });
    return success(report);
  },

  getDocuments: query((db, _user, filters) => pageOf(newest(db.documents).map(({ chunks, ...document }) => document), filters)),
  getDocument: query((db, _user, id) => success(find(db.documents, id, 'Document'))),
  async uploadDocument(file) {
    const user = userForRequest(true);
    if (!file?.size || !/\.(pdf|txt)$/i.test(file.name)) fail(400, 'Choose a non-empty PDF or TXT file.');
    if (file.size > 5242880) fail(413, 'Document exceeds 5 MB.');
    const pdf = /\.pdf$/i.test(file.name);
    let chunks = [];
    if (pdf) {
      if (await file.slice(0, 5).text() !== '%PDF-') fail(400, 'The file does not have a valid PDF signature.');
    } else {
      let text;
      try { text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()); }
      catch { fail(400, 'TXT files must be UTF-8 text.'); }
      if (/[\x00-\x08\x0e-\x1f]/.test(text) || !text.trim()) fail(400, 'The text file is empty or invalid.');
      text = text.normalize('NFKC').replace(/\s+/g, ' ').trim();
      if (text.length > 200000) fail(413, 'Document exceeds the extracted text limit.');
      for (let start = 0; start < text.length; start += 880) {
        const textPart = text.slice(start, start + 1000);
        chunks.push({ chunkIndex: chunks.length, chunkId: 'chunk-' + (chunks.length + 1), text: textPart });
        if (start + 1000 >= text.length) break;
      }
    }
    await wait(210);
    return success(writeDatabase((db) => {
      const record = { _id: newId(), filename: file.name, mimeType: pdf ? 'application/pdf' : 'text/plain',
        size: file.size, chunkCount: chunks.length, chunks, ...(pdf && { previewUnavailable: true }),
        uploadedBy: user.id, uploadedByName: user.name, createdAt: now(), updatedAt: now() };
      db.documents.push(record);
      const { chunks: _chunks, ...metadata } = record;
      return metadata;
    }));
  },
  deleteDocument: mutate((db, _user, id) => {
    find(db.documents, id, 'Document');
    db.documents = db.documents.filter(({ _id }) => _id !== id);
    return { id };
  }),

  async sendMessage(payload) {
    await wait(360);
    if (!payload.message?.trim() || payload.message.length > 2000) fail(400, 'Enter a message of up to 2,000 characters.');
    const user = userForRequest();
    return success(writeDatabase((db) => simulateChat(db, user, payload)));
  },
  getActions: query((db, user, filters) => pageOf(newest(db.actions.filter(({ userId }) => userId === user.id)).map(publicAction)
    .filter(({ status }) => !filters?.status || status === filters.status), filters), true),
  getAction: query((db, user, id) => success(publicAction(find(db.actions.filter(({ userId }) => userId === user.id), id, 'Action'))), true),
  approveAction: mutate((db, user, id) => {
    const result = decideAction(db, user, id, true);
    if (result.candidate) auditStage(db, user, result.candidate, result.action.currentStage, id);
    return result;
  }),
  rejectAction: mutate((db, user, id) => decideAction(db, user, id, false)),
  getDashboard: query((db, user) => {
    const stageCounts = Object.fromEntries(stages.map((stage) => [stage, db.candidates.filter((record) => record.stage === stage).length]));
    return success({
      totalJobs: db.jobs.length, openJobs: db.jobs.filter(({ status }) => status === 'open').length,
      totalCandidates: db.candidates.length, interviews: stageCounts.interview, hired: stageCounts.hired, stageCounts,
      recentCandidates: newest(db.candidates).slice(0, 6).map((candidate) => decorate(db, candidate)),
      recentActivity: user.role === 'recruiter' ? newest(db.audit, 'timestamp').slice(0, 5) : [],
    });
  }),
  getAuditLogs: query((db, _user, filters = {}) => pageOf(newest(db.audit.filter((event) =>
    (!filters.source || event.source === filters.source) &&
    (!filters.search || contains(filters.search, event.candidateName, event.userName, event.actionType)) &&
    (!filters.candidateId || event.candidateId === filters.candidateId)), 'timestamp'), filters), true),
};
