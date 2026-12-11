import request from 'supertest';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'vitest';
import { createApp } from '../src/app.js';

const app = createApp({ clientOrigin: 'http://localhost:5173' });

describe('Express API', () => {
  it('reports HTTP health and sets the configured CORS origin', async () => {
    await request(app)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173')
      .expect('Access-Control-Allow-Origin', 'http://localhost:5173')
      .expect(200, { status: 'ok' });
  });

  it('returns JSON for an unknown route', async () => {
    await request(app)
      .get('/api/missing')
      .expect(404, { success: false, message: 'Route not found' });
  });

  it('handles malformed JSON without returning parser internals', async () => {
    await request(app)
      .post('/api/health')
      .type('json')
      .send('{')
      .expect(400, { success: false, message: 'Invalid JSON body' });
  });

  it('serves frontend routes while keeping missing assets and unknown API paths as 404s', async () => {
    const clientDirectory = await mkdtemp(join(tmpdir(), 'hireflow-static-test-'));
    await writeFile(join(clientDirectory, 'index.html'), '<html><title>HireFlow test build</title></html>');
    await writeFile(join(clientDirectory, 'bundle.js'), 'console.log("test");');
    const hosting = request(createApp({ clientDirectory }));
    await hosting.get('/dashboard').set('Accept', 'text/html').expect(200, /HireFlow test build/);
    await hosting.get('/bundle.js').expect(200).expect('Content-Type', /javascript/);
    await hosting.get('/missing.js').expect(404);
    await hosting.get('/api/missing').set('Accept', 'text/html')
      .expect(404, { success: false, message: 'Route not found' });
    await hosting.get('/api/health').expect(200, { status: 'ok' });
  });

  it('offers Candidate signup and blocks public Recruiter signup in production', async () => {
    const production = request(createApp({ config: { NODE_ENV: 'production', JWT_SECRET: 'test-only-production-signup-secret' } }));
    await production.get('/api/auth/signup-options').expect(200, { success: true, data: { roles: ['candidate'] } });
    await production.post('/api/auth/register').send({
      name: 'Demo Recruiter', email: 'recruiter@example.test', password: 'long testing password', role: 'recruiter',
    }).expect(403);
    await request(app).get('/api/auth/signup-options').expect(200, { success: true, data: { roles: ['candidate', 'recruiter'] } });
  });
});
