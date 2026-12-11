import Papa from 'papaparse';
import { candidateDefaults, candidateSchema } from '../../utils/forms.js';
import { fail } from './database.js';

const aliases = {
  name: ['name', 'full_name', 'candidate_name'], email: ['email', 'email_address'], phone: ['phone', 'mobile'],
  skills: ['skills'], experienceYears: ['experience', 'experience_years'], noticePeriodDays: ['notice_period', 'notice_period_days'],
  stage: ['stage', 'status'], currentCompany: ['company', 'current_company'], location: ['location'],
};
const stageAlias = new Map([['new', 'applied'], ['screened', 'screening'], ['in screening', 'screening'],
  ['interviewing', 'interview'], ['offered', 'offer'], ['offer made', 'offer']]);

function measure(value, notice) {
  if (/^(?:|n\/?a|unknown|not available|-)$/i.test(value)) return '';
  if (notice && /^(?:immediate(?:ly)?|immediate joining|available now)$/i.test(value)) return 0;
  const match = (notice ? /^(\d+)\s*(days?|weeks?|months?)?$/i : /^(\d+(?:\.\d+)?)\s*(years?|yrs?)?$/i).exec(value);
  if (!match) throw new Error(notice ? 'Invalid notice period' : 'Invalid experience');
  const unit = match[2]?.toLowerCase();
  return Number(match[1]) * (unit?.startsWith('week') ? 7 : unit?.startsWith('month') ? 30 : 1);
}

export function parseImport(source, jobId) {
  if (source.includes('\0')) fail(400, 'CSV must contain text.');
  const parsed = Papa.parse(source, { delimiter: ',', skipEmptyLines: 'greedy', preview: 1002 });
  const [headers, ...rows] = parsed.data;
  if (!headers || !rows.length) fail(400, 'CSV has no data rows.');
  if (rows.length > 1000) fail(400, 'CSV exceeds 1,000 rows.');
  if (parsed.errors.some(({ row }) => row == null || row === 0)) fail(400, 'Malformed CSV header.');
  const cleaned = headers.map((header) => header.trim().toLowerCase().replace(/[\s-]+/g, '_'));
  const matches = Object.fromEntries(Object.entries(aliases).map(([key, names]) =>
    [key, cleaned.flatMap((header, i) => names.includes(header) ? [i] : [])]));
  if (!matches.name.length || !matches.email.length) fail(400, 'CSV needs name and email columns.');
  if (Object.values(matches).some((indices) => indices.length > 1)) fail(400, 'CSV contains ambiguous columns.');
  const malformed = new Set(parsed.errors.map(({ row }) => row));
  return rows.map((cells, index) => {
    const row = index + 2;
    if (malformed.has(index + 1) || cells.length !== headers.length) return { row, reason: 'Malformed CSV row' };
    const raw = Object.fromEntries(Object.entries(matches).map(([key, [position]]) => [key, cells[position] ?? '']));
    const fields = Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, value.trim()]));
    try {
      const stage = fields.stage.toLowerCase();
      const phone = fields.phone.replace(/[\s().-]/g, '');
      if (phone && !/^(?:\+|00)?\d{5,20}$/.test(phone)) throw new Error('Invalid phone number');
      const data = candidateSchema.parse({
        ...candidateDefaults, ...fields, jobId, phone, stage: stageAlias.get(stage) || stage || 'applied',
        skills: fields.skills.split(/[,;|]/).map((part) => part.trim()).filter(Boolean),
        experienceYears: measure(fields.experienceYears, false), noticePeriodDays: measure(fields.noticePeriodDays, true),
      });
      const normalized = cleaned.some((header, i) => header !== headers[i]) || Object.keys(raw).some((key) => {
        const value = data[key];
        return raw[key] !== (Array.isArray(value) ? value.join(',') : value == null ? '' : String(value))
          && !(key === 'stage' && !raw[key]);
      });
      return { row, data, normalized };
    } catch (error) {
      const field = error.issues?.[0]?.path[0];
      const reason = { name: 'Missing or invalid name', email: 'Invalid email address', stage: 'Unknown stage' }[field];
      return { row, reason: reason ?? (field ? 'Invalid ' + field : error.message) };
    }
  });
}
