import { z } from 'zod';
import PendingAction from '../models/PendingAction.js';
import { actionView, resolveAction } from '../services/actions.js';
import { paginate, requireRecord, send } from '../utils/http.js';
import { emptyBody, idParams, pageFields } from '../utils/validation.js';

export async function list(req, res) {
  const { status, ...page } = z.strictObject({ ...pageFields, status: z.literal('pending').optional() }).parse(req.query);
  const filter = { userId: req.user._id };
  if (status === 'pending') Object.assign(filter, { status, expiresAt: { $gt: new Date() } });
  const result = await paginate(PendingAction, filter, page);
  result.data = result.data.map(actionView);
  res.json(result);
}

export async function get(req, res) {
  const { id } = idParams.parse(req.params);
  const action = requireRecord(await PendingAction.findOne({ _id: id, userId: req.user._id }).lean(), 'Action');
  return send(res, actionView(action));
}

export function resolve(approve) {
  return async (req, res) => {
    emptyBody.parse(req.body);
    return send(res, await resolveAction(req.user, idParams.parse(req.params).id, approve));
  };
}
