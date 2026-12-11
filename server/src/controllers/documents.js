import { z } from 'zod';
import Document from '../models/Document.js';
import { extractDocument } from '../services/documents.js';
import { paginate, requireRecord, send } from '../utils/http.js';
import { emptyBody, idParams, pageFields } from '../utils/validation.js';

export async function list(req, res) {
  res.json(await paginate(Document, {}, z.strictObject(pageFields).parse(req.query)));
}

export async function get(req, res) {
  return send(res, requireRecord(await Document.findById(idParams.parse(req.params).id).lean(), 'Document'));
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
