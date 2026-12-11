import { z } from 'zod';
import { employmentTypes, jobStatuses, stages } from './recruitment.js';

const short = (max) => z.string().trim().max(max);
const skillList = z.array(short(60).min(1)).max(30)
  .transform((values) => [...new Set(values.map((value) => value.toLowerCase()))]);
const nullableNumber = (schema) => z.preprocess(
  (value) => value === '' || value === null || value === undefined ? null : Number(value),
  schema.nullable(),
);

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address')),
  password: z.string().min(6, 'Enter at least 6 characters')
    .refine((value) => new TextEncoder().encode(value).length <= 72, 'Use at most 72 UTF-8 bytes'),
});

export const jobSchema = z.object({
  title: short(150).min(1, 'Enter a job title'),
  department: short(100), location: short(150), description: short(8000),
  employmentType: z.enum(employmentTypes), skills: skillList, status: z.enum(jobStatuses),
});

export const candidateSchema = z.object({
  name: short(150).min(1, 'Enter a full name'),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a valid email address')),
  phone: short(40), jobId: z.string().regex(/^[a-f0-9]{24}$/i, 'Select a job opening'),
  currentCompany: short(150), location: short(150), skills: skillList, stage: z.enum(stages), notes: short(4000),
  experienceYears: nullableNumber(z.number().min(0).max(100)),
  noticePeriodDays: nullableNumber(z.number().int('Enter whole days').min(0).max(3650)),
});

export const jobDefaults = {
  title: '', department: '', location: '', description: '', employmentType: 'full-time', skills: [], status: 'draft',
};
export const candidateDefaults = {
  name: '', email: '', phone: '', jobId: '', currentCompany: '', location: '',
  skills: [], stage: 'applied', notes: '', experienceYears: '', noticePeriodDays: '',
};

export function formDefaults(defaults, record) {
  return Object.fromEntries(Object.entries(defaults).map(([key, fallback]) => [key, record?.[key] ?? fallback]));
}
