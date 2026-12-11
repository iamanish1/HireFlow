import request from 'supertest';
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
});
