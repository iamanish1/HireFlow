import mongoose from 'mongoose';
import { employmentTypes, jobStatuses } from '../utils/constants.js';

const schema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  description: String,
  department: String,
  location: String,
  employmentType: { type: String, enum: employmentTypes, default: 'full-time' },
  skills: [String],
  status: { type: String, enum: jobStatuses, default: 'draft', index: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  candidateWriteVersion: { type: Number, default: 0, select: false },
  demoKey: { type: String, unique: true, sparse: true, select: false },
}, { timestamps: true });

export default mongoose.model('Job', schema);
