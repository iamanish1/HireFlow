import { STATUS_CODES } from 'node:http';
import { ZodError } from 'zod';
import { HttpError } from '../utils/http.js';

export function notFound(_req, _res, next) {
  next(new HttpError(404, 'Route not found'));
}

export function errorHandler(error, _req, res, next) {
  if (res.headersSent) return next(error);
  let status = 500;
  let message = 'Internal server error';

  if (error instanceof HttpError) {
    ({ status, message } = error);
  } else if (error instanceof ZodError) {
    status = 400;
    message = error.issues.map(({ path, message: issue }) =>
      (path.length ? path.join('.') + ': ' : '') + issue).join('; ');
  } else if (error.code === 11000) {
    status = 409;
    message = 'A record with these unique fields already exists';
  } else if (error.name === 'MulterError') {
    status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    message = status === 413 ? 'File is too large' : 'Invalid multipart upload';
  } else if (error.type === 'entity.parse.failed') {
    status = 400;
    message = 'Invalid JSON body';
  } else if (error.code === 20 && error.codeName === 'IllegalOperation') {
    status = 503;
    message = 'This operation requires a MongoDB replica set';
  } else if (Number.isInteger(error.status) && error.status >= 400 && error.status < 500) {
    status = error.status;
    message = STATUS_CODES[status] ?? 'Request failed';
  } else {
    console.error('Unexpected request failure', error.name, typeof error.code === 'number' ? error.code : '');
  }

  return res.status(status).json({ success: false, message });
}
