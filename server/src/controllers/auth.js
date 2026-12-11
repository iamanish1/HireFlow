import bcrypt from 'bcryptjs';
import { z } from 'zod';
import User from '../models/User.js';
import { generateToken } from '../utils/token.js';
import { HttpError, send } from '../utils/http.js';
import { email, password } from '../utils/validation.js';

const schema = z.strictObject({ email, password });
// Compare against a dummy hash for unknown accounts to keep the bcrypt work comparable.
const dummyHash = bcrypt.hashSync('unused login comparison value', 12);
const publicUser = ({ _id, name, email, role }) => ({ id: String(_id), name, email, role });

export function login(config) {
  return async (req, res) => {
    if (!config.JWT_SECRET) throw new HttpError(503, 'Authentication is unavailable');
    const credentials = schema.parse(req.body);
    const user = await User.findOne({ email: credentials.email }).select('+passwordHash').lean();
    const valid = await bcrypt.compare(credentials.password, user?.passwordHash ?? dummyHash);
    if (!user || !valid) throw new HttpError(401, 'Invalid email or password');
    res.json({ success: true, token: generateToken(user._id, config), user: publicUser(user) });
  };
}

export function me(req, res) {
  return send(res, publicUser(req.user));
}
