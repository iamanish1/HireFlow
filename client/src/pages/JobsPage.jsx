import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { JobForm } from '../components/RecruitmentForms.jsx';
import { JobTable } from '../components/RecruitmentTables.jsx';
import { Button, ConfirmDialog, ErrorState, PageHeader, SearchInput, Select, Skeleton } from '../components/ui.jsx';
import { useRecruiter } from '../context/AuthContext.jsx';
import { keys, useDebounce, useJobs, useSave } from '../hooks/data.js';
import { services } from '../services/index.js';
import { jobStatuses } from '../utils/recruitment.js';

export default function JobsPage() {
  const recruiter = useRecruiter();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [form, setForm] = useState(null);
  const [remove, setRemove] = useState(null);
  const status = jobStatuses.includes(params.get('status')) ? params.get('status') : '';
  const result = useJobs({ search: useDebounce(search), status, page, limit: 10 });
  const deletion = useSave((id) => services.deleteJob(id), {
    invalidate: [keys.jobs, keys.dashboard], success: 'Job deleted', onSuccess: () => { setRemove(null); setPage(1); },
  });
  function setStatus(value) {
    setParams(value ? { status: value } : {}, { replace: true });
    setPage(1);
  }
  return <>
    <PageHeader title="Jobs" description="Manage job openings and track recruitment opportunities."
      actions={recruiter && <Button variant="primary" icon={Plus} onClick={() => setForm({})}>Create job</Button>} />
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <div className="min-w-56 flex-1 sm:max-w-sm"><SearchInput value={search} placeholder="Search by job title or department"
        onChange={(value) => { setSearch(value); setPage(1); }} /></div>
      <Select aria-label="Job status" options={jobStatuses} placeholder="All statuses" value={status} onChange={(event) => setStatus(event.target.value)} />
      {(search || status) && <Button variant="ghost" onClick={() => { setSearch(''); setStatus(''); }}>Clear filters</Button>}
      <span className="ml-auto text-xs text-muted" aria-live="polite">{result.data?.pagination.total ?? '—'} jobs</span>
    </div>
    {result.isPending ? <Skeleton /> : result.isError ? <ErrorState error={result.error} retry={result.refetch} /> :
      <JobTable result={result.data} setPage={setPage} actions={recruiter ? { edit: (job) => setForm({ job }),
        remove: (job) => { deletion.reset(); setRemove(job); } } : null} />}
    {form && <JobForm job={form.job} onClose={() => setForm(null)} />}
    {remove && <ConfirmDialog title={'Delete ' + remove.title + '?'} description="This job can only be deleted after its candidate applications are removed or moved to another job."
      confirmText="Delete job" onClose={() => setRemove(null)} onConfirm={() => deletion.mutate(remove._id)} busy={deletion.isPending} error={deletion.error} />}
  </>;
}
