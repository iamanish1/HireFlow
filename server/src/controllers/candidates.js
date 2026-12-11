import { z } from 'zod';
import Candidate from '../models/Candidate.js';
import { stages } from '../utils/constants.js';
import { literalRegex, paginate, requireRecord, send } from '../utils/http.js';
import { candidateBody, idParams, objectId, pageFields, requiredText, skills, text, unsignedQuery } from '../utils/validation.js';
import { addJobTitles, createCandidate, knownNoticeAtMost, updateCandidate } from '../services/candidates.js';

const patch = candidateBody.partial().refine((value) => Object.keys(value).length > 0, 'Provide a field to update');
const listQuery = z.strictObject({
  ...pageFields, search: requiredText(100).optional(), jobId: objectId.optional(),
  stage: z.enum(stages).optional(), skills: text(600).optional(),
  maxNoticePeriodDays: unsignedQuery.pipe(z.number().int().max(3650)).optional(),
});
const stageBody = z.strictObject({ stage: z.enum(stages) });

export async function list(req, res) {
  const query = listQuery.parse(req.query);
  const filter = {};
  if (query.jobId) filter.jobId = query.jobId;
  if (query.stage) filter.stage = query.stage;
  if (query.skills) filter.skills = { $all: skills.parse(query.skills.split(',')) };
  if (query.maxNoticePeriodDays !== undefined) filter.noticePeriodDays = knownNoticeAtMost(query.maxNoticePeriodDays);
  if (query.search) {
    const search = literalRegex(query.search);
    filter.$or = [{ name: search }, { email: search }];
  }
  const result = await paginate(Candidate, filter, query);
  result.data = await addJobTitles(result.data);
  res.json(result);
}

export async function get(req, res) {
  const { id } = idParams.parse(req.params);
  const candidate = requireRecord(await Candidate.findById(id).lean(), 'Candidate');
  const [data] = await addJobTitles([candidate]);
  return send(res, data);
}

export async function create(req, res) {
  return send(res, await createCandidate(candidateBody.parse(req.body), req.user._id), 201);
}

export async function update(req, res) {
  const { id } = idParams.parse(req.params);
  return send(res, await updateCandidate(id, patch.parse(req.body), req.user._id));
}

export async function stage(req, res) {
  const { id } = idParams.parse(req.params);
  return send(res, await updateCandidate(id, stageBody.parse(req.body), req.user._id));
}

export async function remove(req, res) {
  const { id } = idParams.parse(req.params);
  requireRecord(await Candidate.findByIdAndDelete(id), 'Candidate');
  return send(res, { id });
}
