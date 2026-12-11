import { label, notice, stages } from '../../utils/recruitment.js';
import { decorate, fail, find, newId, now } from './database.js';

const fallback = { answer: "I don't know based on the available information.", sources: [], pendingAction: null };
const clean = (value = '') => value.replace(/[\\*_[\]`~<>|]/g, '\\$&');
const reply = (answer, sources = [], pendingAction = null) => ({ answer, sources, pendingAction });
const stageIn = (text) => {
  if (/\b(?:interviewing|interviews?)\b/i.test(text)) return 'interview';
  return stages.find((stage) => new RegExp('\\b' + stage + '\\b', 'i').test(text));
};
const candidateSource = (candidate) => ({
  id: 'candidate:' + candidate._id, type: 'candidate', label: candidate.name, recordId: candidate._id,
  excerpt: label(candidate.stage) + ' · ' + notice(candidate.noticePeriodDays) + ' notice',
});
function chunksFor(db, pattern) {
  return db.documents.flatMap((document) => (document.chunks ?? []).filter(({ text }) => pattern.test(text))
    .map(({ chunkId, text, pageNumber }) => ({
      id: 'document:' + document._id + ':' + chunkId, type: 'document', label: document.filename,
      recordId: document._id, chunkId, excerpt: text, ...(pageNumber && { pageNumber }),
    }))).slice(0, 3);
}

function mentionsName(query, name) {
  return name.toLowerCase().split(/\s+/).some((part) => {
    const token = part.replace(/[^a-z]/gi, '');
    return token.length > 2 && new RegExp('(?:^|[^a-z])' + token + '(?:$|[^a-z])').test(query);
  });
}

export function simulateChat(db, user, { message, history = [] }) {
  const query = message.toLowerCase().trim();
  if (/^(?:yes|approve|confirm|okay|do it)[.! ]*$/.test(query)) {
    return reply('Use the approval buttons on the proposed change to confirm or reject it.');
  }

  const prior = history.at(-1)?.toLowerCase() ?? '';
  const followUp = /\b(move|change|update|advance|reject)\b/.test(prior) && query.length < 80 &&
    db.candidates.some(({ name }) => mentionsName(query, name));
  if (/\b(move|change|update|advance|reject)\b/.test(query) || followUp) {
    if (user.role !== 'recruiter') fail(403, 'Only recruiters can propose changes.');
    const next = stageIn(query) ?? (followUp ? stageIn(prior) : undefined);
    if (!next) return reply('Which hiring stage should I propose?');
    const matches = db.candidates.filter(({ name }) => query.includes(name.toLowerCase()) || mentionsName(query, name));
    const exact = matches.filter(({ name }) => query.includes(name.toLowerCase()));
    const candidates = exact.length ? exact : matches;
    const job = db.jobs.find(({ title }) => query.includes(title.toLowerCase()));
    const scoped = job ? candidates.filter(({ jobId }) => jobId === job._id) : candidates;
    if (!scoped.length) return reply('Which candidate should I move to ' + label(next) + '? Include their full name.');
    if (scoped.length > 1) return reply('I found more than one matching application. Which one did you mean?\n\n' +
      scoped.slice(0, 8).map((candidate, i) => '- ' + clean(candidate.name) + ' · ' + clean(decorate(db, candidate).jobTitle) + ' [' + (i + 1) + ']').join('\n'),
      scoped.slice(0, 8).map(candidateSource));
    const [candidate] = scoped;
    if (candidate.stage === next) return reply(clean(candidate.name) + ' is already in ' + label(next) + ' [1].', [candidateSource(candidate)]);
    const pendingAction = {
      id: newId(), type: 'update_candidate_stage', userId: user.id, candidateId: candidate._id,
      candidateName: candidate.name, jobTitle: decorate(db, candidate).jobTitle,
      currentStage: candidate.stage, proposedStage: next, expectedVersion: candidate._version,
      status: 'pending', createdAt: now(), updatedAt: now(), expiresAt: new Date(Date.now() + 600000).toISOString(),
    };
    db.actions.push(pendingAction);
    return reply('Review the proposed stage change for ' + clean(candidate.name) + ' [1].', [candidateSource(candidate)], publicAction(pendingAction));
  }

  if (/\b(pipeline|stage counts|stage breakdown)\b/.test(query)) {
    const job = db.jobs.find(({ title }) => query.includes(title.toLowerCase()));
    const candidates = job ? db.candidates.filter(({ jobId }) => jobId === job._id) : db.candidates;
    const counts = Object.fromEntries(stages.map((stage) => [stage, candidates.filter((candidate) => candidate.stage === stage).length]));
    const source = { id: 'pipeline:' + (job?._id ?? 'all'), type: 'pipeline', label: job ? job.title + ' pipeline' : 'Hiring pipeline',
      ...(job && { recordId: job._id }), excerpt: Object.entries(counts).map(([stage, count]) => label(stage) + ': ' + count).join(' · ') };
    return reply('The pipeline contains **' + candidates.length + ' applications** [1].\n\n| Stage | Candidates |\n| --- | ---: |\n' +
      Object.entries(counts).map(([stage, count]) => '| ' + label(stage) + ' | ' + count + ' |').join('\n'), [source]);
  }

  const days = /\b(\d{1,4})\s*days?\b/.exec(query);
  const wantsCandidates = /\b(candidates?|applicants?|who|which people)\b/.test(query);
  const availability = /\b(join\w*|notice|availab\w*|immediate\w*)\b/.test(query);
  const policyRequest = /\b(polic\w*|requirement\w*|guideline\w*|eligib\w*|approval\w*)\b/.test(query);
  const stage = stageIn(query);
  const policySources = availability ? chunksFor(db, /joining|notice period/i) :
    /offer|approval/.test(query) ? chunksFor(db, /offer approval|written offer/i) :
    /interview|feedback/.test(query) ? chunksFor(db, /interview process|structured feedback/i) :
    /eligib/.test(query) ? chunksFor(db, /eligibility/i) : [];
  const rule = policySources[0]?.excerpt.match(/within (\d+) (?:calendar )?days?/i);
  const policyLimit = rule ? Number(rule[1]) : undefined;
  let maximum = days ? Number(days[1]) : /immediate/.test(query) ? 0 : undefined;
  if (maximum === undefined && wantsCandidates && availability && policyRequest) {
    maximum = policyLimit;
  }

  if (wantsCandidates && (maximum !== undefined || stage)) {
    const job = db.jobs.find(({ title }) => query.includes(title.toLowerCase()));
    const matches = db.candidates.filter((candidate) =>
      (!job || candidate.jobId === job._id) && (!stage || candidate.stage === stage) &&
      (maximum === undefined || (candidate.noticePeriodDays != null && candidate.noticePeriodDays <= maximum)));
    const pipeline = { id: 'pipeline:' + (job?._id ?? 'all') + ':filter:' + (stage ?? 'any') + ':' + (maximum ?? 'any'),
      type: 'pipeline', label: 'Candidate search results',
      ...(job && { recordId: job._id }), excerpt: matches.length + ' matching candidate applications' };
    const visible = matches.slice(0, 8);
    const sources = [pipeline, ...visible.map(candidateSource), ...(policyRequest && policySources.length ? [policySources[0]] : [])];
    const intro = policyRequest && policyLimit !== undefined ? 'The sample policy says candidates should be available within ' +
      policyLimit + ' days [' + sources.length + '].\n\n' : '';
    return reply(intro + '**' + matches.length + ' candidates** match' + (job ? ' for ' + clean(job.title) : '') + ' [1].' +
      (visible.length ? '\n\n' + visible.map((candidate, i) => '- **' + clean(candidate.name) + '** · ' +
        clean(decorate(db, candidate).jobTitle) + ' · ' + (maximum === undefined ? label(candidate.stage) : notice(candidate.noticePeriodDays)) +
        ' [' + (i + 2) + ']').join('\n') : '') + (matches.length > visible.length ? '\n\nShowing the first eight matches.' : '') +
      (maximum !== undefined ? '\n\nCandidates with unknown notice periods are excluded.' : ''), sources);
  }

  if (policyRequest && policySources.length) {
    return reply(policySources.map((source, i) => clean(source.excerpt) + ' [' + (i + 1) + ']').join('\n\n'), policySources);
  }
  if (/\bjobs?\b/.test(query) && /\b(open|list|show|which)\b/.test(query)) {
    const jobs = db.jobs.filter((job) => !query.includes('open') || job.status === 'open').slice(0, 8);
    if (!jobs.length) return fallback;
    return reply(jobs.map((job, i) => '- **' + clean(job.title) + '** · ' + label(job.status) + ' [' + (i + 1) + ']').join('\n'),
      jobs.map((job) => ({ id: 'job:' + job._id, type: 'job', label: job.title, recordId: job._id, excerpt: job.description })));
  }
  return fallback;
}

export function publicAction({ userId, expectedVersion, ...action }) {
  return { ...action, status: action.status === 'pending' && Date.parse(action.expiresAt) <= Date.now() ? 'expired' : action.status };
}

export function decideAction(db, user, id, approve) {
  const action = find(db.actions.filter(({ userId }) => userId === user.id), id, 'Action');
  if (action.status === 'expired' || (action.status === 'pending' && Date.parse(action.expiresAt) <= Date.now())) {
    action.status = 'expired';
    return { error: [410, 'This action expired. Ask the assistant for a new proposal.'] };
  }
  if (action.status !== 'pending') return { error: [409, 'This action has already been processed.'] };
  action.updatedAt = now();
  if (!approve) {
    action.status = 'rejected';
    return { action: publicAction(action) };
  }
  const candidate = db.candidates.find(({ _id }) => _id === action.candidateId);
  if (!candidate || candidate.stage !== action.currentStage || candidate._version !== action.expectedVersion) {
    action.status = 'failed';
    return { error: [409, 'The candidate changed after this proposal. Ask for a new proposal.'] };
  }
  candidate.stage = action.proposedStage;
  candidate._version++;
  candidate.updatedAt = now();
  action.status = 'approved';
  action.executedAt = now();
  return { action: publicAction(action), candidate: decorate(db, candidate) };
}
