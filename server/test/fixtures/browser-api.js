import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { createApp } from '../../src/app.js';

const db = await MongoMemoryReplSet.create({ replSet: { count: 1, ip: '127.0.0.1' } });
const env = {
  ...process.env, NODE_ENV: 'test', PORT: '5190', CLIENT_ORIGIN: 'http://127.0.0.1:5191',
  MONGODB_URI: db.getUri('hireflow_browser_test'), JWT_SECRET: 'isolated browser integration JWT secret only',
  GROQ_API_KEY: '', GROQ_MODEL: '', RECRUITER_EMAIL: 'recruiter@hireflow.test',
  VIEWER_EMAIL: 'viewer@hireflow.test', RECRUITER_PASSWORD: 'browser-test-recruiter',
  VIEWER_PASSWORD: 'browser-test-viewer', ACTION_EXPIRY_MINUTES: '10',
  ACCOUNT_SETUP_CODE: 'isolated-browser-account-setup-code',
  RECRUITER_SETUP_CODE: 'isolated-browser-recruiter-setup-code',
};
Object.assign(process.env, env);
const { loadEnv } = await import('../../src/config/env.js');

const tool = (name, args) => ({ id: 'test_' + name, type: 'function', function: { name, arguments: JSON.stringify(args) } });
const tools = (...tool_calls) => ({ choices: [{ message: { tool_calls } }] });
const answer = (text, sourceIds = []) => ({ choices: [{ message: { content: JSON.stringify({ answer: text, sourceIds }) } }] });

// Only the external provider is simulated. Tool execution, citations, data, and approvals use the real API and database.
async function scriptedProvider({ messages }) {
  const current = messages.filter(({ role }) => role === 'user').at(-1).content;
  if (current === 'Simulate provider outage') throw new Error('Provider unavailable');
  const recentTools = messages.filter(({ role }) => role === 'tool').flatMap(({ content }) => {
    const result = JSON.parse(content);
    return Array.isArray(result) ? result : [];
  });
  const documents = recentTools.filter(({ source }) => source.type === 'document');
  const candidates = recentTools.filter(({ source }) => source.type === 'candidate');
  const move = /^Move Mira Vale to (interview|offer)$/i.exec(current);
  if (move) {
    if (!candidates.length) return tools(tool('search_candidates', { name: 'Mira Vale', limit: 1 }));
    return tools(tool('propose_stage_update', { candidateId: candidates[0].source.recordId, newStage: move[1].toLowerCase() }));
  }
  if (/^Which candidates can join within 30 days\?$/i.test(current)) {
    if (!candidates.length) return tools(tool('search_candidates', { maxNoticePeriodDays: 30, limit: 4 }));
    return answer(candidates.map(({ source }, i) => '- ' + source.label + ' [' + (i + 1) + ']').join('\n'),
      candidates.map(({ source }) => source.id));
  }
  if (/policy|requirements/i.test(current)) {
    if (!documents.length) return tools(tool('search_documents', { query: 'joining notice period calendar days' }));
    if (/^Which candidates satisfy/i.test(current) && !candidates.length) {
      const requirement = documents.find(({ source }) => /within (\d+) calendar days/.test(source.excerpt));
      const limit = Number(requirement?.source.excerpt.match(/within (\d+) calendar days/)[1]);
      if (!Number.isFinite(limit) || !limit) return answer("I don't know based on the available information.");
      return tools(tool('search_candidates', { maxNoticePeriodDays: limit, limit: 3 }));
    }
    const policy = documents.find(({ source }) => /within \d+ calendar days/.test(source.excerpt)) ?? documents[0];
    return answer(policy.source.excerpt + ' [1]' + (candidates.length ? '\n\n' +
      candidates.map(({ source }, i) => '- ' + source.label + ' [' + (i + 2) + ']').join('\n') : ''),
    [policy.source.id, ...candidates.map(({ source }) => source.id)]);
  }
  return answer("I don't know based on the available information.");
}

let server;
async function shutdown() {
  server?.closeAllConnections();
  server?.close();
  await mongoose.disconnect();
  await db.stop();
}
try {
  const seed = spawn(process.execPath, ['scripts/seedDemoData.js'], {
    cwd: new URL('../../', import.meta.url), env: process.env, stdio: 'inherit', windowsHide: true,
  });
  const [code] = await once(seed, 'exit');
  if (code) throw new Error('Isolated demo seed failed');
  const config = loadEnv();
  await mongoose.connect(config.MONGODB_URI);
  // Initialize indexes on this connection before requests enter the fixture server.
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  server = createServer(createApp({ clientOrigin: config.CLIENT_ORIGIN, config, complete: scriptedProvider }));
  server.listen(config.PORT, '127.0.0.1');
  await once(server, 'listening');
  console.log('Isolated browser API listening');
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, shutdown);
} catch (error) {
  await shutdown();
  throw error;
}
