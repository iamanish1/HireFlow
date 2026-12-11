import mongoose from 'mongoose';
import { z } from 'zod';
import Job from '../models/Job.js';
import Candidate from '../models/Candidate.js';
import { employmentTypes, jobStatuses } from '../utils/constants.js';
import { HttpError, literalRegex, paginate, requireRecord, send } from '../utils/http.js';
import { idParams, pageFields, requiredText, skills, text } from '../utils/validation.js';
import { lockJob } from '../services/candidates.js';

const body = z.strictObject({
  title: requiredText(150), description: text(8000).optional(), department: text(100).optional(),
  location: text(150).optional(), employmentType: z.enum(employmentTypes).optional(),
  skills: skills.optional(), status: z.enum(jobStatuses).optional(),
});
const patch = body.partial().refine((value) => Object.keys(value).length > 0, 'Provide a field to update');
const listQuery = z.strictObject({
  ...pageFields, search: requiredText(100).optional(), status: z.enum(jobStatuses).optional(),
});

export async function list(req, res) {
  const query = listQuery.parse(req.query);
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.search) {
    const search = literalRegex(query.search);
    filter.$or = [{ title: search }, { department: search }];
  }
  res.json(await paginate(Job, filter, query));
}

export async function get(req, res) {
  const { id } = idParams.parse(req.params);
  return send(res, requireRecord(await Job.findById(id).lean(), 'Job'));
}

export async function create(req, res) {
  const job = await Job.create({ ...body.parse(req.body), createdBy: req.user._id });
  const { candidateWriteVersion, demoKey, ...data } = job.toObject();
  return send(res, data, 201);
}

export async function update(req, res) {
  const { id } = idParams.parse(req.params);
  const changes = patch.parse(req.body);
  const job = await Job.findByIdAndUpdate(id, { $set: changes }, { returnDocument: 'after', runValidators: true }).lean();
  return send(res, requireRecord(job, 'Job'));
}

export async function remove(req, res) {
  const { id } = idParams.parse(req.params);
  await mongoose.connection.transaction(async (session) => {
    await lockJob(id, session);
    if (await Candidate.exists({ jobId: id }).session(session)) {
      throw new HttpError(409, 'Job still has associated candidates');
    }
    await Job.deleteOne({ _id: id }, { session });
  });
  return send(res, { id });
}
