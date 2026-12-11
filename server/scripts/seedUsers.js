import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { z } from 'zod';
import { fileURLToPath } from 'node:url';
import { connectDatabase } from '../src/config/database.js';
import { loadEnv } from '../src/config/env.js';
import User from '../src/models/User.js';
import { email, password } from '../src/utils/validation.js';

export async function seedUsers() {
  const accounts = z.array(z.strictObject({
    name: z.string(), role: z.enum(['recruiter', 'viewer']), email, password,
  })).parse([
    { name: 'Demo Recruiter', role: 'recruiter', email: process.env.RECRUITER_EMAIL ?? 'recruiter@hireflow.test',
      password: process.env.RECRUITER_PASSWORD },
    { name: 'Demo Viewer', role: 'viewer', email: process.env.VIEWER_EMAIL ?? 'viewer@hireflow.test',
      password: process.env.VIEWER_PASSWORD },
  ]);
  if (accounts[0].email === accounts[1].email) throw new Error('Seed accounts need distinct emails');
  await User.init();
  const users = {};
  for (const { role, password: plaintext, ...fields } of accounts) {
    const existing = await User.findOne({ email: fields.email });
    if (existing) {
      if (existing.role !== role) throw new Error('Existing seed account has a different role');
      users[role] = existing;
      continue;
    }
    const passwordHash = await bcrypt.hash(plaintext, 12);
    const now = new Date();
    const user = await User.findOneAndUpdate({ email: fields.email }, {
      $setOnInsert: { ...fields, role, passwordHash, createdAt: now, updatedAt: now },
    }, { upsert: true, returnDocument: 'after', timestamps: false, runValidators: true });
    if (user.role !== role) throw new Error('Existing seed account has a different role');
    users[role] = user;
  }
  return users;
}

export async function runSeed(seed) {
  try {
    const env = loadEnv();
    await connectDatabase(env.MONGODB_URI, env.MONGODB_DNS_SERVER);
    await seed();
    console.log('Seed completed');
  } catch (error) {
    console.error(error instanceof z.ZodError ? 'Check the seed email and password settings' :
      'Seed failed (' + (error.code ?? error.name) + ')');
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await runSeed(seedUsers);
