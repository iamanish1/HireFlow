import Papa from 'papaparse';
import mongoose from 'mongoose';
import Candidate from '../models/Candidate.js';
import { candidateBody } from '../utils/validation.js';
import { lockJob } from './candidates.js';
import { HttpError } from '../utils/http.js';

const aliases = {
  name: ['name', 'full_name', 'candidate_name'], email: ['email', 'email_address'],
  phone: ['phone', 'mobile'], skills: ['skills'], experience: ['experience', 'experience_years'],
  notice: ['notice_period', 'notice_period_days'], stage: ['stage', 'status'],
  currentCompany: ['company', 'current_company'], location: ['location'],
};
const stageAliases = new Map(Object.entries({
  applied: 'applied', new: 'applied', screening: 'screening', screened: 'screening',
  interview: 'interview', interviewing: 'interview', offer: 'offer', offered: 'offer',
  hired: 'hired', rejected: 'rejected', 'in screening': 'screening', 'offer made': 'offer',
}));
const unknown = /^(?:n\/?a|unknown|not available|-)$/i;

export function parseMeasure(value, isNotice) {
  if (!value || unknown.test(value)) return null;
  if (isNotice && /^(immediate(?:ly)?|immediate joining|available now)$/i.test(value)) return 0;
  const match = (isNotice
    ? /^(\d+)\s*(days?|weeks?|months?)?$/i
    : /^(\d+(?:\.\d+)?)\s*(years?|yrs?)?$/i).exec(value);
  if (!match) throw new Error(isNotice ? 'Invalid notice period' : 'Invalid experience');
  const unit = match[2]?.toLowerCase();
  return Number(match[1]) * (isNotice && unit?.startsWith('week') ? 7 : isNotice && unit?.startsWith('month') ? 30 : 1);
}

export function parseCsv(buffer, jobId) {
  let source;
  try { source = new TextDecoder('utf-8', { fatal: true }).decode(buffer); }
  catch { throw new HttpError(400, 'CSV must be UTF-8 text'); }
  if (source.includes('\0')) throw new HttpError(400, 'CSV must be UTF-8 text');
  const { data, errors } = Papa.parse(source, { delimiter: ',', skipEmptyLines: 'greedy', preview: 1002 });
  const [headers, ...rows] = data;
  if (errors.some(({ row }) => row == null || row === 0)) throw new HttpError(400, 'Malformed CSV header');
  if (!rows.length) throw new HttpError(400, 'CSV has no data rows');
  if (rows.length > 1000) throw new HttpError(400, 'CSV exceeds 1,000 rows');

  const headerKeys = headers.map((header) => header.trim().toLowerCase().replace(/[\s-]+/g, '_'));
  const indexes = Object.fromEntries(Object.entries(aliases).map(([key, names]) =>
    [key, headerKeys.flatMap((header, index) => names.includes(header) ? [index] : [])]));
  if (!indexes.name.length || !indexes.email.length) throw new HttpError(400, 'CSV needs name and email columns');
  if (Object.values(indexes).some((found) => found.length > 1)) throw new HttpError(400, 'CSV contains ambiguous columns');
  const headerNormalized = Object.values(indexes).some(([i]) => i !== undefined && headers[i] !== headerKeys[i]);
  const parseErrors = new Set(errors.map(({ row }) => row));

  return rows.map((cells, i) => {
    const row = i + 2;
    if (parseErrors.has(i + 1) || cells.length !== headers.length) return { row, reason: 'Malformed CSV row' };
    const raw = Object.fromEntries(Object.entries(indexes).map(([key, [index]]) => [key, cells[index] ?? '']));
    const trimmed = Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, value.trim()]));
    const { name, email, notice, experience, currentCompany, location } = trimmed;
    try {
      const stage = trimmed.stage ? stageAliases.get(trimmed.stage.toLowerCase()) : 'applied';
      if (!stage) throw new Error('Unknown stage');
      const phone = trimmed.phone.replace(/[\s().-]/g, '');
      if (phone && !/^(?:\+|00)?\d{5,20}$/.test(phone)) throw new Error('Invalid phone number');
      const fields = candidateBody.parse({
        name, email, jobId, phone: phone || undefined,
        skills: trimmed.skills.split(/[,;|]/).map((part) => part.trim()).filter(Boolean),
        experienceYears: parseMeasure(experience, false), noticePeriodDays: parseMeasure(notice, true),
        stage, currentCompany: currentCompany || undefined, location: location || undefined,
      });
      const normalized = headerNormalized || Object.keys(raw).some((key) => raw[key] !== trimmed[key])
        || email !== fields.email || (!!trimmed.stage && trimmed.stage !== stage)
        || (!!notice && notice !== String(fields.noticePeriodDays))
        || (!!experience && experience !== String(fields.experienceYears))
        || trimmed.phone !== phone || (!!trimmed.skills && trimmed.skills !== fields.skills.join(','));
      return { row, fields, normalized };
    } catch (error) {
      const field = error.issues?.[0]?.path[0];
      const reason = field === 'email' ? 'Invalid email address'
        : field === 'name' ? 'Missing or invalid name' : field ? 'Invalid ' + field : error.message;
      return { row, reason };
    }
  });
}

export async function importCandidates(buffer, jobId, userId) {
  const rows = parseCsv(buffer, jobId);
  return mongoose.connection.transaction(async (session) => {
    await lockJob(jobId, session);
    const report = { totalRows: rows.length, imported: 0, duplicates: 0, invalid: 0, normalizedRows: 0, errors: [] };
    const existing = await Candidate.find({
      jobId, email: { $in: rows.flatMap(({ fields }) => fields ? [fields.email] : []) },
    }).select('email').session(session).lean();
    const seen = new Set(existing.map(({ email }) => email));
    const records = [];
    for (const { row, fields, reason, normalized } of rows) {
      if (reason) {
        report.invalid++;
        report.errors.push({ row, reason });
      } else if (seen.has(fields.email)) {
        report.duplicates++;
        report.errors.push({ row, reason: 'Duplicate application' });
      } else {
        seen.add(fields.email);
        records.push({ ...fields, createdBy: userId });
        if (normalized) report.normalizedRows++;
      }
    }
    if (records.length) await Candidate.insertMany(records, { session, ordered: true });
    report.imported = records.length;
    return report;
  });
}
