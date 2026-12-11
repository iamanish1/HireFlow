import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  CLIENT_ORIGIN: z.url({ protocol: /^https?$/ })
    .transform((url) => new URL(url).origin)
    .default('http://localhost:5173'),
  MONGODB_URI: z.string().regex(/^mongodb(?:\+srv)?:\/\/[^/]/),
  MONGODB_DNS_SERVER: z.union([z.ipv4(), z.ipv6()]).optional(),
});

export function loadEnv() {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    const keys = result.error.issues.map(({ path }) => path.join('.'));
    throw new Error(`Missing or invalid environment variables: ${keys.join(', ')}`);
  }

  return result.data;
}
