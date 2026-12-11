import { FileUp, Plus } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CandidateForm, StageDialog } from '../components/RecruitmentForms.jsx';
import { CandidateTable } from '../components/RecruitmentTables.jsx';
import { CSVImportDialog } from '../components/uploads.jsx';
import { Button, ConfirmDialog, ErrorState, PageHeader, SearchInput, Select, Skeleton } from '../components/ui.jsx';
import { useRecruiter } from '../context/AuthContext.jsx';
import { jobOptions, keys, useCandidates, useDebounce, useJobOptions, useSave } from '../hooks/data.js';
import { services } from '../services/index.js';
import { stages } from '../utils/recruitment.js';

export default function CandidatesPage() {
  const recruiter = useRecruiter();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [skills, setSkills] = useState('');
  const [notice, setNotice] = useState('');
  const [page, setPage] = useState(1);
  const [overlay, setOverlay] = useState(null);
  const jobId = /^[a-f0-9]{24}$/i.test(params.get('jobId') ?? '') ? params.get('jobId') : '';
  const stage = stages.includes(params.get('stage')) ? params.get('stage') : '';
  const jobs = useJobOptions();
  const result = useCandidates({ search: useDebounce(search).trim(), skills: useDebounce(skills).split(',').map((item) => item.trim()).filter(Boolean).join(','),
    maxNoticePeriodDays: useDebounce(notice), jobId, stage, page, limit: 10 });
  const close = () => setOverlay(null);
  const deletion = useSave((id) => services.deleteCandidate(id), {
    invalidate: [keys.candidates, keys.dashboard, keys.actions], success: 'Candidate deleted', onSuccess: () => { close(); setPage(1); },
  });
  function filter(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setPage(1);
    setParams(next, { replace: true });
  }
  return <>
    <PageHeader title="Candidates" description="Manage applicants and monitor their progress through the hiring process."
      actions={recruiter && <><Button icon={FileUp} onClick={() => setOverlay({ type: 'csv' })}>Import CSV</Button>
        <Button icon={Plus} variant="primary" onClick={() => setOverlay({ type: 'form' })}>Add candidate</Button></>} />
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <div className="min-w-48 flex-1"><SearchInput value={search} placeholder="Search by name or email" onChange={(value) => { setSearch(value); setPage(1); }} /></div>
      <Select aria-label="Filter by job" placeholder="All jobs" className="max-w-[220px]" options={jobOptions(jobs.data)} value={jobId}
        onChange={(event) => filter('jobId', event.target.value)} />
      <Select aria-label="Filter by stage" placeholder="All stages" options={stages} value={stage} onChange={(event) => filter('stage', event.target.value)} />
      <input className="control w-32" aria-label="Filter by skills" placeholder="Skills" value={skills} maxLength={120}
        onChange={(event) => { setSkills(event.target.value); setPage(1); }} />
      <input className="control w-28" aria-label="Maximum notice period in days" placeholder="Notice days" value={notice}
        type="number" min="0" max="3650" step="1" onChange={(event) => {
          if (!event.target.value || /^\d{1,4}$/.test(event.target.value) && Number(event.target.value) <= 3650) setNotice(event.target.value);
          setPage(1);
        }} />
      {(search || skills || notice || jobId || stage) && <Button variant="ghost" onClick={() => {
        setSearch(''); setSkills(''); setNotice(''); setPage(1); setParams({}, { replace: true });
      }}>Clear filters</Button>}
      <span className="ml-auto text-xs text-muted" aria-live="polite">{result.data?.pagination.total ?? '—'} candidates</span>
    </div>
    {jobs.isError && <div className="mb-3"><ErrorState error={jobs.error} retry={jobs.refetch} title="Job filters are unavailable" /></div>}
    {result.isPending ? <Skeleton /> : result.isError ? <ErrorState error={result.error} retry={result.refetch} /> :
      <CandidateTable rows={result.data.data} pagination={result.data.pagination} setPage={setPage} actions={recruiter ? {
        edit: (candidate) => setOverlay({ type: 'form', candidate }),
        stage: (candidate) => setOverlay({ type: 'stage', candidate }),
        remove: (candidate) => { deletion.reset(); setOverlay({ type: 'delete', candidate }); },
      } : null} />}
    {overlay?.type === 'form' && <CandidateForm candidate={overlay.candidate} jobId={jobId} onClose={close} />}
    {overlay?.type === 'csv' && <CSVImportDialog onClose={close} initialJobId={jobId} />}
    {overlay?.type === 'stage' && <StageDialog candidate={overlay.candidate} onClose={close} />}
    {overlay?.type === 'delete' && <ConfirmDialog title={'Delete ' + overlay.candidate.name + '?'} description="This permanently removes the application from the hiring pipeline."
      confirmText="Delete candidate" onClose={close} onConfirm={() => deletion.mutate(overlay.candidate._id)}
      busy={deletion.isPending} error={deletion.error} />}
  </>;
}
