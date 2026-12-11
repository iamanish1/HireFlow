import { z } from 'zod';
import { stages } from './constants.js';

export const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
export const password = z.string().min(6).refine((value) => Buffer.byteLength(value, 'utf8') <= 72, {
  message: 'Password must be at most 72 UTF-8 bytes',
});
export const objectId = z.string().regex(/^[0-9a-f]{24}$/i, 'Invalid ObjectId').toLowerCase();
export const idParams = z.strictObject({ id: objectId });
export const text = (max) => z.string().trim().max(max);
export const requiredText = (max) => text(max).min(1);
export const unsignedQuery = z.string().regex(/^\d+$/).transform(Number);
export const pageFields = {
  page: unsignedQuery.pipe(z.number().int().min(1).max(10000)).default(1),
  limit: unsignedQuery.pipe(z.number().int().min(1).max(100)).default(20),
};
export const skills = z.array(requiredText(60).toLowerCase()).max(30)
  .transform((values) => [...new Set(values)]);
export const emptyBody = z.strictObject({}).default({});

export const candidateBody = z.strictObject({
  name: requiredText(150), email, phone: text(40).optional(), jobId: objectId,
  skills: skills.optional(), experienceYears: z.number().nonnegative().max(100).nullable().optional(),
  noticePeriodDays: z.number().int().nonnegative().max(3650).nullable().optional(),
  currentCompany: text(150).optional(), location: text(150).optional(),
  stage: z.enum(stages).optional(), notes: text(4000).optional(),
});
