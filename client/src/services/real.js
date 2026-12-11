import { api, ServiceError, timeouts } from './api.js';
import { saveSession } from './session.js';

const upload = (path, file, fields = {}) => {
  const data = new FormData();
  data.append('file', file);
  Object.entries(fields).forEach(([name, value]) => data.append(name, value));
  return api.post(path, data, { timeout: timeouts.upload });
};

function record(path, id) {
  if (!/^[a-f\d]{24}$/i.test(id ?? '')) throw new ServiceError(404, 'The requested record was not found.');
  return path + '/' + encodeURIComponent(id);
}

const listing = (path, params) => api.get(path, { params: Object.fromEntries(
  Object.entries(params ?? {}).filter(([, value]) => value !== '' && value != null),
) });

export function mapCandidate(record) {
  const job = typeof record.jobId === 'object' && record.jobId !== null ? record.jobId : null;
  return {
    ...record,
    _id: record._id ?? record.id,
    jobId: job ? job._id ?? job.id : record.jobId,
    jobTitle: record.jobTitle ?? job?.title ?? null,
  };
}

const mapData = (response, map) => ({ ...response, data: Array.isArray(response.data)
  ? response.data.map(map) : map(response.data) });
const candidateResult = (request) => request.then((response) => mapData(response, mapCandidate));

export const real = {
  login: ({ email, password }) => api.post('/auth/login', { email, password }),
  getSignupOptions: () => api.get('/auth/signup-options'),
  register: ({ name, email, password, role }) => api.post('/auth/register', { name, email, password, role }),
  getMe: () => api.get('/auth/me'),
  getMyApplications: () => api.get('/auth/applications'),
  getOpenJobs: (page) => listing('/auth/open-jobs', { page, limit: 12 }),
  applyForJob: (jobId) => api.post('/auth/applications', { jobId }),
  logout: async () => saveSession(null),
  getJobs: (filters) => listing('/jobs', filters),
  getJob: (id) => api.get(record('/jobs', id)),
  createJob: (data) => api.post('/jobs', data),
  updateJob: (id, data) => api.patch(record('/jobs', id), data),
  deleteJob: (id) => api.delete(record('/jobs', id)),
  getCandidates: (filters) => candidateResult(listing('/candidates', filters)),
  getCandidate: (id) => candidateResult(api.get(record('/candidates', id))),
  createCandidate: (data) => candidateResult(api.post('/candidates', data)),
  updateCandidate: (id, data) => candidateResult(api.patch(record('/candidates', id), data)),
  updateCandidateStage: (id, stage) => candidateResult(api.patch(record('/candidates', id) + '/stage', { stage })),
  deleteCandidate: (id) => api.delete(record('/candidates', id)),
  importCandidates: (file, jobId) => upload('/candidates/import', file, { jobId }),
  getDocuments: (filters) => listing('/documents', filters),
  getDocument: (id) => api.get(record('/documents', id)),
  uploadDocument: (file) => upload('/documents', file),
  deleteDocument: (id) => api.delete(record('/documents', id)),
  sendMessage: (payload) => api.post('/chat', payload, { timeout: timeouts.chat }),
  getActions: (filters) => listing('/actions', filters),
  getAction: (id) => api.get(record('/actions', id)),
  approveAction: (id) => api.post(record('/actions', id) + '/approve'),
  rejectAction: (id) => api.post(record('/actions', id) + '/reject'),
  getDashboard: async () => mapData(await api.get('/dashboard'), (dashboard) => ({
    ...dashboard, recentCandidates: dashboard.recentCandidates.map(mapCandidate),
  })),
  getAuditLogs: ({ page, limit, source, candidateId } = {}) => listing('/audit-logs', { page, limit, source, candidateId }),
};
