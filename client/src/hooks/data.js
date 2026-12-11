import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { services } from '../services/index.js';
import { errorText } from '../utils/recruitment.js';

export const keys = {
  jobs: 'jobs', candidates: 'candidates', dashboard: 'dashboard', documents: 'documents', actions: 'actions', audit: 'audit',
};

export async function allPages(fn, filters = {}) {
  const first = await fn({ ...filters, page: 1, limit: 100 });
  const data = [...first.data];
  for (let page = 2; page <= first.pagination.totalPages; page++) {
    const result = await fn({ ...filters, page, limit: 100 });
    data.push(...result.data);
  }
  return data;
}
const paged = (key, filters, run) => useQuery({
  queryKey: [key, 'list', filters], queryFn: () => run(filters), placeholderData: keepPreviousData,
});
export const useJobs = (filters) => paged(keys.jobs, filters, services.getJobs);
export const useCandidates = (filters) => paged(keys.candidates, filters, services.getCandidates);
export const useDocuments = (filters) => paged(keys.documents, filters, services.getDocuments);
export const useAudit = (filters, enabled = true) => useQuery({
  queryKey: [keys.audit, filters], queryFn: () => services.getAuditLogs(filters), enabled, placeholderData: keepPreviousData,
});
export const useDashboard = () => useQuery({ queryKey: [keys.dashboard], queryFn: () => services.getDashboard() });
export const useJob = (id) => useQuery({ queryKey: [keys.jobs, 'detail', id], queryFn: () => services.getJob(id), enabled: Boolean(id) });
export const useCandidate = (id) => useQuery({ queryKey: [keys.candidates, 'detail', id], queryFn: () => services.getCandidate(id), enabled: Boolean(id) });
export const useDocument = (id) => useQuery({ queryKey: [keys.documents, 'detail', id], queryFn: () => services.getDocument(id), enabled: Boolean(id) });
export const useAction = (id) => useQuery({ queryKey: [keys.actions, 'detail', id], queryFn: () => services.getAction(id), enabled: Boolean(id) });
export const usePendingActions = (enabled) => useQuery({
  queryKey: [keys.actions, 'pending'],
  queryFn: () => allPages(services.getActions, { status: 'pending' }),
  enabled,
});
export const useJobOptions = () => useQuery({ queryKey: [keys.jobs, 'all'], queryFn: () => allPages(services.getJobs) });
export const useAllCandidates = (filters) => useQuery({
  queryKey: [keys.candidates, 'all', filters], queryFn: () => allPages(services.getCandidates, filters),
});
export const jobOptions = (jobs = []) => jobs.map(({ _id, title }) => ({ value: _id, text: title }));

export function useSave(run, { invalidate = [], success, onSuccess, onError } = {}) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: run,
    async onSuccess(result) {
      await Promise.all(invalidate.map((key) => cache.invalidateQueries({ queryKey: [key] })));
      if (success) toast.success(success);
      return onSuccess?.(result);
    },
    onError(error) {
      toast.error(errorText(error));
      return onError?.(error);
    },
  });
}

export function useDebounce(value, ms = 250) {
  const [result, setResult] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setResult(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return result;
}
