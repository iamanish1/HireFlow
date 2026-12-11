import { beforeEach, describe, expect, it } from 'vitest';
import { mock, getDemoAccounts } from '../src/services/mock/index.js';
import { saveSession } from '../src/services/session.js';
import { readDatabase, writeDatabase } from '../src/services/mock/database.js';
import { candidateDefaults, candidateSchema } from '../src/utils/forms.js';
import { experience, notice } from '../src/utils/recruitment.js';

async function signIn(role = 'recruiter') {
  const { email, password } = getDemoAccounts().find((entry) => entry.role === role);
  const { user, token } = await mock.login({ email, password });
  saveSession({ user, token });
}
async function propose(name = 'Mira Vale', stage = 'offer') {
  const response = await mock.sendMessage({ message: 'Move ' + name + ' to ' + stage, history: [] });
  return response.data.pendingAction;
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe('recruitment prototype', () => {
  it('validates candidate form fields and distinguishes missing values from zero', () => {
    const input = { ...candidateDefaults, name: 'Sample Person', email: ' TEST@EXAMPLE.COM ', jobId: 'a'.repeat(24) };
    expect(candidateSchema.parse(input)).toMatchObject({ email: 'test@example.com', noticePeriodDays: null, experienceYears: null });
    expect(candidateSchema.parse({ ...input, noticePeriodDays: '0', experienceYears: '0' })).toMatchObject({ noticePeriodDays: 0, experienceYears: 0 });
    expect(candidateSchema.safeParse({ ...input, noticePeriodDays: '1.5' }).success).toBe(false);
    expect(notice(null)).toBe('Unknown');
    expect(notice(0)).toBe('Immediate');
    expect(experience(0)).toBe('Fresher');
  });

  it('creates and edits jobs, creates candidates and rejects duplicate or orphaning writes', async () => {
    await signIn();
    const { data: job } = await mock.createJob({ title: 'Example job' });
    expect((await mock.updateJob(job._id, { status: 'open' })).data.status).toBe('open');
    const profile = { jobId: job._id, name: 'Sample One', email: 'one@example.com' };
    const { data: candidate } = await mock.createCandidate(profile);
    await expect(mock.createCandidate({ ...profile, email: 'ONE@example.com' })).rejects.toMatchObject({ status: 409 });
    await expect(mock.deleteJob(job._id)).rejects.toMatchObject({ status: 409 });
    await mock.updateCandidateStage(candidate._id, 'interview');
    expect((await mock.getAuditLogs({ candidateId: candidate._id })).data[0]).toMatchObject({ source: 'manual', after: { stage: 'interview' } });
    expect((await mock.getDashboard()).data.totalCandidates).toBe(25);
    await mock.deleteCandidate(candidate._id);
    expect((await mock.deleteJob(job._id)).data).toEqual({ id: job._id });
  });

  it('parses a real CSV and reports normalized, duplicate, and invalid records', async () => {
    await signIn();
    const jobId = readDatabase().jobs[0]._id;
    const content = ' Full Name ,Email,Notice Period,Company\n"Vale, Test",VALE@EXAMPLE.COM,2 weeks,"Company, Inc."\n' +
      'Duplicate,vale@example.com,0,Example\nInvalid,not-email,0,Example\n';
    const bytes = new TextEncoder().encode(content);
    const file = { name: 'sample.csv', size: bytes.length, arrayBuffer: async () => bytes.buffer };
    const { data } = await mock.importCandidates(file, jobId);
    expect(data).toMatchObject({ totalRows: 3, imported: 1, invalid: 1, duplicates: 1, normalizedRows: 1 });
    expect(data.errors).toMatchObject([{ row: 3, reason: 'Duplicate application' }, { row: 4, reason: 'Invalid email address' }]);
    expect(readDatabase().candidates.find(({ email }) => email === 'vale@example.com')).toMatchObject({
      name: 'Vale, Test', noticePeriodDays: 14, currentCompany: 'Company, Inc.',
    });
  });

  it('derives availability and policy citations from current records and asks about ambiguous names', async () => {
    await signIn();
    const { data } = await mock.sendMessage({ message: 'Find candidates who meet our joining requirements.' });
    const db = readDatabase();
    expect(data.sources.some(({ type }) => type === 'document')).toBe(true);
    expect(data.sources.filter(({ type }) => type === 'candidate').every(({ recordId }) =>
      db.candidates.find(({ _id }) => _id === recordId).noticePeriodDays != null)).toBe(true);
    const ambiguous = await mock.sendMessage({ message: 'Move Mira to interview' });
    expect(ambiguous.data.pendingAction).toBeNull();
    expect(ambiguous.data.answer).toContain('more than one');
  });

  it('leaves the record unchanged until approval, then writes one audit event', async () => {
    await signIn();
    const action = await propose();
    const { candidateId } = action;
    expect((await mock.getCandidate(candidateId)).data.stage).toBe(action.currentStage);
    await mock.sendMessage({ message: 'approve' });
    expect((await mock.getCandidate(candidateId)).data.stage).toBe(action.currentStage);
    const approvals = await Promise.allSettled([mock.approveAction(action.id), mock.approveAction(action.id)]);
    expect(approvals.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected']);
    expect((await mock.getCandidate(candidateId)).data.stage).toBe('offer');
    expect(readDatabase().audit.filter(({ actionId }) => actionId === action.id)).toHaveLength(1);
  });

  it('rejects denied, stale, expired, and rejected proposals without mutating candidates', async () => {
    await signIn();
    const denied = await propose();
    await signIn('viewer');
    await expect(mock.approveAction(denied.id)).rejects.toMatchObject({ status: 403 });
    await expect(propose()).rejects.toMatchObject({ status: 403 });
    await expect(mock.getAuditLogs()).rejects.toMatchObject({ status: 403 });
    await signIn();
    await mock.rejectAction(denied.id);
    await expect(mock.approveAction(denied.id)).rejects.toMatchObject({ status: 409 });
    const expired = await propose();
    writeDatabase((db) => { db.actions.find(({ id }) => id === expired.id).expiresAt = new Date(0).toISOString(); });
    await expect(mock.approveAction(expired.id)).rejects.toMatchObject({ status: 410 });
    const stale = await propose();
    await mock.updateCandidate(stale.candidateId, { notes: 'Changed after proposal' });
    await expect(mock.approveAction(stale.id)).rejects.toMatchObject({ status: 409 });
    expect((await mock.getCandidate(stale.candidateId)).data.stage).toBe(stale.currentStage);
    expect(readDatabase().audit.some(({ actionId }) => [stale.id, denied.id, expired.id].includes(actionId))).toBe(false);
  });
});
