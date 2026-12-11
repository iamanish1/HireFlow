import bcrypt from 'bcryptjs';
import { z } from 'zod';
import User from '../models/User.js';
import { generateToken } from '../utils/token.js';
import { HttpError, send } from '../utils/http.js';
import { email, password } from '../utils/validation.js';

const loginSchema = z.strictObject({ email, password });
const dummyHash = bcrypt.hashSync('unused login comparison value', 12);
const publicUser = ({ _id, name, email, role }) => ({ id: String(_id), name, email, role });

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
