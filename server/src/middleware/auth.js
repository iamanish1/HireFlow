import User from '../models/User.js';
import { verifyToken } from '../utils/token.js';
import { HttpError } from '../utils/http.js';

export function authenticate(secret) {
  return async (req, _res, next) => {
    const match = /^Bearer ([^\s]+)$/i.exec(req.get('authorization') ?? '');
    let id;
    try {
      if (!match || !secret) throw new Error('Missing credentials');
      id = verifyToken(match[1], secret);
    } catch {
      throw new HttpError(401, 'Authentication required');
    }

    req.user = await User.findById(id).select('name email role recruiterApproved').lean();
    if (!req.user) throw new HttpError(401, 'Authentication required');
    next();
  };
}
