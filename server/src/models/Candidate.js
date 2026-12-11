import mongoose from 'mongoose';
import { stages } from '../utils/constants.js';

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, trim: true, lowercase: true },
  phone: String,
  jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true, index: true },
  skills: [String],
  experienceYears: { type: Number, min: 0, default: null },
  noticePeriodDays: { type: Number, min: 0, default: null },
  currentCompany: String,
  location: String,
  stage: { type: String, enum: stages, default: 'applied', index: true },
  notes: String,
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  accountId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
}, { timestamps: true, optimisticConcurrency: true });

schema.index({ email: 1, jobId: 1 }, { unique: true });

export default mongoose.model('Candidate', schema);
