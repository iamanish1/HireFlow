import mongoose from 'mongoose';
import { roles } from '../utils/constants.js';

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, lowercase: true, trim: true, unique: true },
  passwordHash: { type: String, required: true, select: false },
  passwordHAsh: { type: String, select: false },
  role: { type: String, required: true, enum: roles, default: 'viewer' },
  recruiterApproved: Boolean,
}, { timestamps: true });

export default mongoose.model('User', schema);
