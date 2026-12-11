import bcrypt from 'bcryptjs';
import { createHash, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import User from '../models/User.js';
import { generateToken } from '../utils/token.js';
import { HttpError, send } from '../utils/http.js';
import { email, password, requiredText } from '../utils/validation.js';

const loginSchema = z.strictObject({ email, password });
const registrationSchema = z.strictObject({
  name: requiredText(100), email, password: password.refine((value) => value.length >= 12, 'Use at least 12 characters'),
  setupCode: z.string().trim().min(1).max(128),
});
const dummyHash = bcrypt.hashSync('unused login comparison value', 12);
const publicUser = ({ _id, name, email, role }) => ({ id: String(_id), name, email, role });
const digest = (value) => createHash('sha256').update(value).digest();

export function register(config) {
  return async (req, res) => {
    if ((!config.ACCOUNT_SETUP_CODE && !config.RECRUITER_SETUP_CODE) || !config.JWT_SECRET) {
      throw new HttpError(503, 'Account setup is disabled. Contact your workspace administrator.');
    }
    const { name, email, password, setupCode } = registrationSchema.parse(req.body);
    const hash = digest(setupCode);
    const viewer = config.ACCOUNT_SETUP_CODE && timingSafeEqual(hash, digest(config.ACCOUNT_SETUP_CODE));
    const recruiter = config.RECRUITER_SETUP_CODE && timingSafeEqual(hash, digest(config.RECRUITER_SETUP_CODE));
    if (!viewer && !recruiter) {
      throw new HttpError(403, 'Invalid workspace setup code.');
    }
    const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 12), role: recruiter && !viewer ? 'recruiter' : 'viewer' });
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
