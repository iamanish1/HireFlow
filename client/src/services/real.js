import { api } from './api.js';
import { saveSession } from './session.js';

const upload = (path, file, fields = {}) => {
  const data = new FormData();
  data.append('file', file);
  Object.entries(fields).forEach(([name, value]) => data.append(name, value));
  return api.post(path, data);
};
const record = (path, id) => path + '/' + encodeURIComponent(id);
const listing = (path, params) => api.get(path, { params: Object.fromEntries(
  Object.entries(params ?? {}).filter(([, value]) => value !== '' && value != null),
) });

export const real = {
  login: (credentials) => api.post('/auth/login', credentials),
  getMe: () => api.get('/auth/me'),
  logout: async () => saveSession(null),
  getJobs: (filters) => listing('/jobs', filters),
  getJob: (id) => api.get(record('/jobs', id)),
  createJob: (data) => api.post('/jobs', data),
  updateJob: (id, data) => api.patch(record('/jobs', id), data),
  deleteJob: (id) => api.delete(record('/jobs', id)),
  getCandidates: (filters) => listing('/candidates', filters),
  getCandidate: (id) => api.get(record('/candidates', id)),
  createCandidate: (data) => api.post('/candidates', data),
  updateCandidate: (id, data) => api.patch(record('/candidates', id), data),
  updateCandidateStage: (id, stage) => api.patch(record('/candidates', id) + '/stage', { stage }),
  deleteCandidate: (id) => api.delete(record('/candidates', id)),
  importCandidates: (file, jobId) => upload('/candidates/import', file, { jobId }),
  getDocuments: (filters) => listing('/documents', filters),
  getDocument: (id) => api.get(record('/documents', id)),
  uploadDocument: (file) => upload('/documents', file),
  deleteDocument: (id) => api.delete(record('/documents', id)),
  sendMessage: (payload) => api.post('/chat', payload, { timeout: 35000 }),
  getActions: (filters) => listing('/actions', filters),
  getAction: (id) => api.get(record('/actions', id)),
  approveAction: (id) => api.post(record('/actions', id) + '/approve', {}),
  rejectAction: (id) => api.post(record('/actions', id) + '/reject', {}),
  getDashboard: () => api.get('/dashboard'),
  getAuditLogs: ({ page, limit } = {}) => listing('/audit-logs', { page, limit }),
};
