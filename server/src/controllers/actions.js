import { z } from 'zod';
import PendingAction from '../models/PendingAction.js';
import { actionView, resolveAction } from '../services/actions.js';
import { paginate, requireRecord, send } from '../utils/http.js';
import { emptyBody, idParams, pageFields } from '../utils/validation.js';

export async function list(req, res) {
  const result = await paginate(PendingAction, { userId: req.user._id }, z.strictObject(pageFields).parse(req.query));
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
