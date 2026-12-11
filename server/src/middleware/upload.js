import multer from 'multer';
import { HttpError } from '../utils/http.js';

export function upload(maxBytes, fields) {
  const receive = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxBytes, files: 1, fields, fieldSize: 256, parts: fields + 2 },
  }).single('file');
  return (req, res, next) => {
    if (!req.is('multipart/form-data')) throw new HttpError(400, 'Expected multipart/form-data');
    receive(req, res, (error) => {
      if (error) return next(error.code ? error : new HttpError(400, 'Malformed multipart upload'));
      if (!req.file?.size) return next(new HttpError(400, 'A non-empty file is required'));
      next();
    });
  };
}
