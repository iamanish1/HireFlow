import { readFile } from 'node:fs/promises';
import mongoose from 'mongoose';
import Job from '../src/models/Job.js';
import Candidate from '../src/models/Candidate.js';
import Document from '../src/models/Document.js';
import { stages } from '../src/utils/constants.js';
import { extractDocument } from '../src/services/documents.js';
import { lockJob } from '../src/services/candidates.js';
import { runSeed, seedUsers } from './seedUsers.js';

const openings = [
  { title: 'Backend Developer', department: 'Engineering', skills: ['node.js', 'mongodb'] },
  { title: 'Product Designer', department: 'Design', skills: ['figma', 'research'] },
  { title: 'Customer Success Associate', department: 'Operations', skills: ['onboarding', 'documentation'] },
  { title: 'Reporting Analyst', department: 'Analytics', skills: ['sql', 'excel'] },
];
const names = ['Mira Vale', 'Arun Pine', 'Nina Lake', 'Ishan Finch', 'Riya Ames', 'Leo Frost',
  'Zoya Ash', 'Devin Reed', 'Ira Glen', 'Neel Stone', 'Tara Vale', 'Avi Moss',
  'Kavi Birch', 'Sara Snow', 'Pia Lark', 'Omar Lake', 'Lina Brook', 'Milan Hill'];

await runSeed(async () => {
  const { recruiter } = await seedUsers();
  await Promise.all([Job.init(), Candidate.init(), Document.init()]);
  const jobs = [];
  for (const [index, job] of openings.entries()) {
    const demoKey = 'hireflow-job-' + index;
    const now = new Date();
    jobs.push(await Job.findOneAndUpdate({ demoKey }, { $setOnInsert: {
      ...job, status: index === 3 ? 'draft' : 'open', location: 'Remote', employmentType: 'full-time',
      createdBy: recruiter._id, description: 'Sample position for the HireFlow demo.', createdAt: now, updatedAt: now,
    } }, { returnDocument: 'after', upsert: true, timestamps: false }));
  }
  for (const [index, name] of names.entries()) {
    const job = jobs[index % jobs.length];
    const email = 'candidate-' + (index + 1) + '@hireflow.test';
    await mongoose.connection.transaction(async (session) => {
      await lockJob(job._id, session);
      const now = new Date();
      await Candidate.updateOne({ email, jobId: job._id }, { $setOnInsert: {
        name, stage: stages[index % stages.length], skills: job.skills, experienceYears: index % 7,
        noticePeriodDays: [0, 15, 30, 60, null][index % 5], createdBy: recruiter._id,
        createdAt: now, updatedAt: now, __v: 0,
      } }, { upsert: true, session, timestamps: false });
    });
  }
  const buffer = await readFile(new URL('../../sample-data/recruitment-policy.txt', import.meta.url));
  const policy = await extractDocument({
    buffer, originalname: 'recruitment-policy.txt', mimetype: 'text/plain', size: buffer.length,
  });
  const now = new Date();
  await Document.updateOne({ demoKey: 'hireflow-policy' }, { $setOnInsert: {
    ...policy, uploadedBy: recruiter._id, createdAt: now, updatedAt: now,
  } }, { upsert: true, timestamps: false });
});
