import mongoose from 'mongoose';
import { stages } from '../utils/constants.js';

const id = mongoose.Schema.Types.ObjectId;
const schema = new mongoose.Schema({
  actionId: { type: id, ref: 'PendingAction', unique: true, sparse: true },
  userId: { type: id, ref: 'User', required: true },
  candidateId: { type: id, ref: 'Candidate', required: true },
  actionType: { type: String, required: true },
  before: { stage: { type: String, enum: stages, required: true } },
  after: { stage: { type: String, enum: stages, required: true } },
  source: { type: String, enum: ['manual', 'ai'], required: true },
  timestamp: { type: Date, default: Date.now, index: true },
});

export default mongoose.model('AuditLog', schema);
