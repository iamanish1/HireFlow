import { beforeEach, expect, it, vi } from 'vitest';
import { api, apiBaseURL, normalizeApiError } from '../src/services/api.js';
import { real, mapCandidate } from '../src/services/real.js';
import { saveSession, getSession } from '../src/services/session.js';

const id = 'abcdef0123456789abcdef01';

beforeEach(() => {
  saveSession(null);
  vi.restoreAllMocks();
});

it('normalizes the base URL and separates network, timeout, and HTTP errors', () => {
  expect(apiBaseURL('http://localhost:5000/api/api/')).toBe('http://localhost:5000/api');
  expect(apiBaseURL('http://localhost:5000')).toBe('http://localhost:5000/api');
  expect(apiBaseURL('/api')).toBe('/api');
  expect(() => apiBaseURL('http://localhost:5000/apiVITE_DATA_MODE=api')).toThrow(/each setting on its own line/);
  expect(normalizeApiError({ code: 'ECONNABORTED' })).toMatchObject({ code: 'timeout', status: 504 });
  expect(normalizeApiError({ code: 'ERR_NETWORK' })).toMatchObject({ code: 'network', status: 503 });
  expect(normalizeApiError({ response: { status: 409, data: { message: 'Candidate already exists' } } })).toMatchObject({
    status: 409, message: 'Candidate already exists',
  });
  expect(normalizeApiError({ response: { status: 500, data: { message: 'server internals' } } }).message)
    .toBe('The server could not complete the request.');
});

it('preserves zero, null, and metadata during candidate normalization', () => {
  expect(mapCandidate({ id, jobId: { _id: id, title: 'Engineer' }, noticePeriodDays: null, experienceYears: 0, extra: 'metadata' }))
    .toMatchObject({ _id: id, jobId: id, jobTitle: 'Engineer', noticePeriodDays: null, experienceYears: 0, extra: 'metadata' });
});

it('sends the approved action ID in the URL with an empty payload', async () => {
  const post = vi.spyOn(api, 'post').mockResolvedValue({});
  await real.approveAction(id);
  await real.rejectAction(id);
  expect(post.mock.calls).toEqual([['/actions/' + id + '/approve'], ['/actions/' + id + '/reject']]);
});

it('preserves multipart field names and sends zero-valued filters', async () => {
  const post = vi.spyOn(api, 'post').mockResolvedValue({});
  const file = new File(['name,email'], 'test.csv', { type: 'text/csv' });
  await real.importCandidates(file, id);
  const [path, data, config] = post.mock.calls[0];
  expect(path).toBe('/candidates/import');
  expect(data.get('file').name).toBe('test.csv');
  expect(data.get('jobId')).toBe(id);
  expect(config.timeout).toBeGreaterThan(12000);
  const get = vi.spyOn(api, 'get').mockResolvedValue({ data: [] });
  await real.getCandidates({ stage: '', maxNoticePeriodDays: 0 });
  expect(get).toHaveBeenCalledWith('/candidates', { params: { maxNoticePeriodDays: 0 } });
});

it('clears only the session associated with a protected 401', async () => {
  const original = api.defaults.adapter;
  try {
    api.defaults.adapter = async (config) => {
      expect(config.headers.Authorization).toBe(config.url === '/auth/login' ? undefined : 'Bearer request-token');
      if (config.url === '/dashboard') saveSession({ token: 'new-token' });
      throw { config, response: { status: 401, data: { message: 'Authentication required' } } };
    };
    saveSession({ token: 'request-token' });
    await expect(real.login({ email: 'test@example.com', password: 'invalid' })).rejects.toMatchObject({ status: 401 });
    expect(getSession()?.token).toBe('request-token');
    await expect(real.getDashboard()).rejects.toMatchObject({ status: 401 });
    expect(getSession()?.token).toBe('new-token');
    saveSession({ token: 'request-token' });
    await expect(real.getMe()).rejects.toMatchObject({ status: 401 });
    expect(getSession()).toBeNull();
  } finally { api.defaults.adapter = original; }
});
