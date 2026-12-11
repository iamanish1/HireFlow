import mongoose from 'mongoose';
import { actionStatuses, stageAction, stages } from '../utils/constants.js';

const id = mongoose.Schema.Types.ObjectId;
const schema = new mongoose.Schema({
  type: { type: String, enum: [stageAction], required: true },
  userId: { type: id, ref: 'User', required: true, index: true },
  candidateId: { type: id, ref: 'Candidate', required: true },
  candidateName: { type: String, required: true },
  expectedStage: { type: String, enum: stages, required: true },
  expectedVersion: { type: Number, min: 0, required: true },
  proposedStage: { type: String, enum: stages, required: true },
  status: { type: String, enum: actionStatuses, default: 'pending' },
  expiresAt: { type: Date, required: true },
  executedAt: Date,
}, { timestamps: true, optimisticConcurrency: true });

export default mongoose.model('PendingAction', schema);
