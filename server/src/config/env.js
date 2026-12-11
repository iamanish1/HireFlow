import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });
const optionalValue = z.preprocess((value) => value === '' ? undefined : value, z.string().trim().min(1).optional());
const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  SERVE_CLIENT: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
  ALLOW_RECRUITER_SIGNUP: z.enum(['true', 'false']).optional().transform((value) =>
    value === undefined ? undefined : value === 'true'),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(3).default(0),
  CLIENT_ORIGIN: z.url({ protocol: /^https?$/ })
    .transform((url) => new URL(url).origin)
    .default('http://localhost:5173'),
  MONGODB_URI: z.string().regex(/^mongodb(?:\+srv)?:\/\/[^/]/),
  MONGODB_DNS_SERVER: z.union([z.ipv4(), z.ipv6()]).optional(),
  JWT_SECRET: z.string().refine((value) => Buffer.byteLength(value) >= 32),
  JWT_EXPIRES_IN: z.string().regex(/^[1-9]\d{0,3}[smhd]$/).default('1d'),
  GROQ_API_KEY: optionalValue,
  GROQ_MODEL: optionalValue,
  ACTION_EXPIRY_MINUTES: z.coerce.number().int().min(1).max(60).default(10),
  AGENT_MAX_ROUNDS: z.coerce.number().int().min(1).max(5).default(5),
});

export function loadEnv() {
  const result = envSchema.safeParse({
    ...process.env, CLIENT_ORIGIN: process.env.CLIENT_ORIGIN ?? process.env.CLIENT_URL ?? process.env.RENDER_EXTERNAL_URL,
  });
  if (!result.success) {
    const keys = result.error.issues.map(({ path }) => path.join('.'));
    throw new Error('Missing or invalid environment variables: ' + keys.join(', '));
  }
  return result.data;
}
