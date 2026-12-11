import { HttpError } from '../utils/http.js';

export function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) throw new HttpError(401, 'Authentication required');
    if (!allowedRoles.includes(req.user.role)) throw new HttpError(403, 'Insufficient permissions');
    next();
  };
}
