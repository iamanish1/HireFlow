import { STATUS_CODES } from 'node:http';

export function notFound(_req, res) {
  res.status(404).json({ error: { message: 'Route not found' } });
}

export function errorHandler(error, _req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  const status = error.status ?? error.statusCode;
  const clientError = Number.isInteger(status) && status >= 400 && status < 500;

  if (!clientError) {
    console.error(error);
    return res.status(500).json({ error: { message: 'Internal server error' } });
  }

  const message = error.type === 'entity.parse.failed'
    ? 'Invalid JSON body'
    : STATUS_CODES[status] ?? 'Request failed';

  return res.status(status).json({ error: { message } });
}
