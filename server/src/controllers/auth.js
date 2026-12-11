import bcrypt from 'bcryptjs';
import { z } from 'zod';
import User from '../models/User.js';
import Candidate from '../models/Candidate.js';
import { addJobTitles } from '../services/candidates.js';
import { generateToken } from '../utils/token.js';
import { HttpError, send } from '../utils/http.js';
import { email, password, requiredText } from '../utils/validation.js';

const loginSchema = z.strictObject({ email, password });
const registrationSchema = z.strictObject({
  name: requiredText(100), email, password: password.refine((value) => value.length >= 12, 'Use at least 12 characters'),
  role: z.enum(['candidate', 'recruiter']),
});
const dummyHash = bcrypt.hashSync('unused login comparison value', 12);
const publicUser = ({ _id, name, email, role, recruiterApproved }) => ({
  id: String(_id), name, email, role, ...(role === 'recruiter' && recruiterApproved === false && { pendingApproval: true }),
});

export function register(config) {
  return async (req, res) => {
    if (!config.JWT_SECRET) throw new HttpError(503, 'Account creation is unavailable.');
    const { name, email, password, role } = registrationSchema.parse(req.body);
    const user = await User.create({
      name, email, passwordHash: await bcrypt.hash(password, 12), role,
      ...(role === 'recruiter' && { recruiterApproved: false }),
    });
    res.status(201).json({ success: true, token: generateToken(user._id, config), user: publicUser(user) });
  };
}

export function login(config) {
  return async (req, res) => {
    if (!config.JWT_SECRET) throw new HttpError(503, 'Authentication is unavailable');
    const credentials = loginSchema.parse(req.body);
    const user = await User.findOne({ email: credentials.email }).select('+passwordHash +passwordHAsh').lean();
    const hash = user?.passwordHash || user?.passwordHAsh;
    const valid = await bcrypt.compare(credentials.password, hash ?? dummyHash);
    if (!hash || !valid) throw new HttpError(401, 'Invalid email or password');

    if (!user.passwordHash && user.passwordHAsh) {
      // Preserve the bcrypt hash and never replace a credential changed by a concurrent request.
      await User.updateOne({ _id: user._id, passwordHash: null, passwordHAsh: hash }, {
        $set: { passwordHash: hash }, $unset: { passwordHAsh: 1 },
      });
    }
    res.json({ success: true, token: generateToken(user._id, config), user: publicUser(user) });
  };
}

export function me(req, res) {
  return send(res, publicUser(req.user));
}

export async function myApplications(req, res) {
  if (req.user.role !== 'candidate') throw new HttpError(403, 'Only Candidate accounts can view personal applications.');
  const records = await Candidate.find({ accountId: req.user._id }).select('jobId stage createdAt')
    .sort({ createdAt: -1 }).lean();
  return send(res, await addJobTitles(records));
}
