import mongoose from 'mongoose';
import Candidate from '../models/Candidate.js';
import PendingAction from '../models/PendingAction.js';
import { stageAction, stages } from '../utils/constants.js';
import { HttpError, requireRecord } from '../utils/http.js';
import { changeStage } from './candidates.js';

export function actionView(action) {
  return {
    id: String(action._id), type: action.type, candidateId: String(action.candidateId),
    candidateName: action.candidateName, currentStage: action.expectedStage, proposedStage: action.proposedStage,
    status: action.status === 'pending' && action.expiresAt <= new Date() ? 'expired' : action.status,
    expiresAt: action.expiresAt, executedAt: action.executedAt,
    createdAt: action.createdAt, updatedAt: action.updatedAt,
  };
}

function requireRecruiter(user) {
  if (user.role !== 'recruiter') throw new HttpError(403, 'Recruiter permissions required');
}

export async function proposeStageUpdate(user, { candidateId, newStage }, expiryMinutes = 10) {
  requireRecruiter(user);
  if (!stages.includes(newStage)) throw new HttpError(400, 'Invalid candidate stage');
  const candidate = requireRecord(await Candidate.findById(candidateId).lean(), 'Candidate');
  if (candidate.stage === newStage) throw new HttpError(409, 'Candidate is already in that stage');

  const action = await PendingAction.create({
    type: stageAction, userId: user._id, candidateId: candidate._id, candidateName: candidate.name,
    expectedStage: candidate.stage, expectedVersion: candidate.__v ?? 0, proposedStage: newStage,
    expiresAt: new Date(Date.now() + expiryMinutes * 60_000),
  });
  return actionView(action);
}

export async function resolveAction(user, id, approve) {
  requireRecruiter(user);
  const outcome = await mongoose.connection.transaction(async (session) => {
    const action = requireRecord(await PendingAction.findOne({ _id: id, userId: user._id }).session(session), 'Action');
    if (action.status === 'expired') throw new HttpError(410, 'Action expired');
    if (action.status !== 'pending') throw new HttpError(409, 'Action has already been resolved');

    const now = new Date();
    if (action.expiresAt <= now) {
      action.status = 'expired';
      await action.save({ session });
      return { error: new HttpError(410, 'Action expired') };
    }
    if (!approve) {
      action.status = 'rejected';
      await action.save({ session });
      return { action: actionView(action) };
    }

    const candidate = await Candidate.findById(action.candidateId).session(session);
    if (action.type !== stageAction || !stages.includes(action.proposedStage) || !candidate
      || candidate.stage !== action.expectedStage || (candidate.__v ?? 0) !== action.expectedVersion
      || candidate.stage === action.proposedStage) {
      action.status = 'failed';
      await action.save({ session });
      return { error: new HttpError(409, 'The proposed change is stale. Create a new proposal.') };
    }

    action.status = 'approved';
    action.executedAt = now;
    await action.save({ session });
    await changeStage(candidate, { stage: action.proposedStage }, { userId: user._id, actionId: action._id, session });
    return { action: actionView(action), candidate };
  });

  if (outcome.error) throw outcome.error;
  return outcome;
}
