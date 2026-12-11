import mongoose from 'mongoose';
import { z } from 'zod';
import Candidate from '../models/Candidate.js';
import Job from '../models/Job.js';
import { jobStatuses, stages } from '../utils/constants.js';
import { HttpError, literalRegex } from '../utils/http.js';
import { objectId, requiredText, skills } from '../utils/validation.js';
import { addJobTitles, knownNoticeAtMost, pipelineCounts } from './candidates.js';
import { searchDocuments } from './documents.js';
import { proposeStageUpdate } from './actions.js';

const limit = z.number().int().min(1).max(10).optional();
const candidateProjection = 'name jobId stage skills noticePeriodDays experienceYears';
const jobProjection = 'title department location status employmentType skills description';
const tiny = (value) => value?.slice(0, 500);
const boundedSkills = (values = []) => values.slice(0, 8).map(tiny);

function candidateResult(candidate) {
  const recordId = String(candidate._id);
  const { name, stage, jobTitle, noticePeriodDays, experienceYears } = candidate;
  const source = { id: 'candidate:' + recordId, type: 'candidate', label: tiny(name), recordId,
    excerpt: 'Stage: ' + stage + '. Notice period: ' + (noticePeriodDays == null ? 'unknown' : noticePeriodDays + ' days') };
  return { source, data: { name: tiny(name), stage, jobId: String(candidate.jobId), jobTitle: tiny(jobTitle),
    noticePeriodDays: noticePeriodDays ?? null, experienceYears: experienceYears ?? null,
    skills: boundedSkills(candidate.skills) } };
}

function jobResult(job) {
  const recordId = String(job._id);
  const source = { id: 'job:' + recordId, type: 'job', label: tiny(job.title), recordId,
    excerpt: tiny(job.description) || 'Status: ' + job.status };
  return { source, data: { title: tiny(job.title), department: tiny(job.department),
    location: tiny(job.location), status: job.status, employmentType: job.employmentType,
    skills: boundedSkills(job.skills), description: tiny(job.description) } };
}

const queryText = requiredText(100).optional();
const tools = {
  search_candidates: {
    description: 'Find candidates by name, job title or ID, stage, skills and known notice period.',
    schema: z.strictObject({ name: queryText, jobId: objectId.optional(), jobTitle: queryText,
      stage: z.enum(stages).optional(), maxNoticePeriodDays: z.number().int().min(0).max(3650).optional(),
      skills: skills.optional(), limit }),
    async run(args) {
      const filter = {};
      if (args.name) filter.name = literalRegex(args.name);
      if (args.jobId) filter.jobId = args.jobId;
      if (args.jobTitle) {
        const jobs = await Job.find({ title: literalRegex(args.jobTitle), ...(args.jobId && { _id: args.jobId }) }).select('_id').limit(100).lean();
        filter.jobId = { $in: jobs.map(({ _id }) => _id) };
      }
      if (args.stage) filter.stage = args.stage;
      if (args.maxNoticePeriodDays !== undefined) filter.noticePeriodDays = knownNoticeAtMost(args.maxNoticePeriodDays);
      if (args.skills?.length) filter.skills = { $all: args.skills };
      const candidates = await Candidate.find(filter).select(candidateProjection).sort({ name: 1, _id: 1 }).limit(args.limit ?? 5).lean();
      return (await addJobTitles(candidates)).map(candidateResult);
    },
  },
  get_candidate: {
    description: 'Read a candidate by exact record ID.',
    schema: z.strictObject({ candidateId: objectId }),
    async run({ candidateId }) {
      const candidate = await Candidate.findById(candidateId).select(candidateProjection).lean();
      return candidate ? (await addJobTitles([candidate])).map(candidateResult) : [];
    },
  },
  list_jobs: {
    description: 'List jobs and their details, optionally by status or title/department search.',
    schema: z.strictObject({ status: z.enum(jobStatuses).optional(), search: queryText, limit }),
    async run(args) {
      const filter = args.status ? { status: args.status } : {};
      if (args.search) {
        const search = literalRegex(args.search);
        filter.$or = [{ title: search }, { department: search }];
      }
      return (await Job.find(filter).select(jobProjection).sort({ title: 1, _id: 1 }).limit(args.limit ?? 5).lean()).map(jobResult);
    },
  },
  get_pipeline_stats: {
    description: 'Get exact pipeline stage counts across all jobs or a job ID.',
    schema: z.strictObject({ jobId: objectId.optional() }),
    async run({ jobId }) {
      const job = jobId ? await Job.findById(jobId).select('title').lean() : null;
      if (jobId && !job) return [];
      const stageCounts = await pipelineCounts(jobId ? { jobId: new mongoose.Types.ObjectId(jobId) } : {});
      return [{ source: { id: 'pipeline:' + (jobId ?? 'all'), type: 'pipeline',
        label: job ? tiny(job.title) + ' pipeline' : 'Hiring pipeline',
        ...(jobId && { recordId: jobId }), excerpt: Object.entries(stageCounts).map(([stage, count]) => stage + ': ' + count).join(', ') },
      data: { stageCounts } }];
    },
  },
  search_documents: {
    description: 'Find relevant policy excerpts for a search query.',
    schema: z.strictObject({ query: requiredText(500), limit: z.number().int().min(1).max(5).optional() }),
    async run({ query, limit }) {
      return (await searchDocuments(query, limit)).map((source) => ({ source }));
    },
  },
  propose_stage_update: {
    description: 'Create a pending stage change for explicit user review. Never executes the update.',
    schema: z.strictObject({ candidateId: objectId, newStage: z.enum(stages) }),
    async run(args, user, expiry) {
      return proposeStageUpdate(user, args, expiry);
    },
  },
};

export function toolDefinitions(user) {
  return Object.entries(tools).filter(([name]) => user.role === 'recruiter' || name !== 'propose_stage_update')
    .map(([name, { description, schema }]) => {
      const { $schema, ...parameters } = z.toJSONSchema(schema, { io: 'input' });
      return { type: 'function', function: { name, description, parameters } };
    });
}

export async function executeTool(call, user, expiry) {
  const { name, arguments: raw } = call.function ?? {};
  if (!Object.hasOwn(tools, name)) throw new HttpError(400, 'Unknown tool');
  if (typeof raw !== 'string' || raw.length > 2000) throw new HttpError(400, 'Invalid tool arguments');
  if (name === 'propose_stage_update' && user.role !== 'recruiter') throw new HttpError(403, 'Recruiter permissions required');

  let args;
  try { args = tools[name].schema.parse(JSON.parse(raw)); }
  catch { throw new HttpError(400, 'Invalid tool arguments'); }
  return tools[name].run(args, user, expiry);
}
