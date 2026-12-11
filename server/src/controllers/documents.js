import { z } from 'zod';
import Document from '../models/Document.js';
import { extractDocument } from '../services/documents.js';
import { paginate, requireRecord, send } from '../utils/http.js';
import { emptyBody, idParams, pageFields } from '../utils/validation.js';
import User from '../models/User.js';

async function labelUploaders(documents) {
  const ids = [...new Set(documents.map(({ uploadedBy }) => String(uploadedBy)))];
  const users = await User.find({ _id: { $in: ids } }).select('name').lean();
  const names = new Map(users.map(({ _id, name }) => [String(_id), name]));
  return documents.map((document) => ({ ...document, uploadedByName: names.get(String(document.uploadedBy)) }));
}

export async function list(req, res) {
  const result = await paginate(Document, {}, z.strictObject(pageFields).parse(req.query));
  result.data = await labelUploaders(result.data);
  res.json(result);
}

export async function get(req, res) {
  const document = requireRecord(await Document.findById(idParams.parse(req.params).id).select('+chunks').lean(), 'Document');
  const [data] = await labelUploaders([document]);
  return send(res, data);
}

export async function create(req, res) {
  emptyBody.parse(req.body);
  const stored = await Document.create({ ...await extractDocument(req.file), uploadedBy: req.user._id });
  const { chunks, ...data } = stored.toObject();
  return send(res, data, 201);
}

export async function remove(req, res) {
  const { id } = idParams.parse(req.params);
  requireRecord(await Document.findByIdAndDelete(id), 'Document');
  return send(res, { id });
}
