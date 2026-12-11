import { MapPin, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useRecruiter } from '../context/AuthContext.jsx';
import { BackLink } from '../components/layout.jsx';
import { CandidateForm, JobForm } from '../components/RecruitmentForms.jsx';
import { CandidateTable, StageSummary } from '../components/RecruitmentTables.jsx';
import { Details, Section, SkillTags, Tabs } from '../components/recordDetails.jsx';
import { Badge, Button, ErrorState, PageHeader, SearchInput, Select, Skeleton } from '../components/ui.jsx';
import { useAllCandidates, useCandidates, useDebounce, useJob } from '../hooks/data.js';
import { date, label, stages } from '../utils/recruitment.js';

function JobCandidates({ id, recruiter, onAdd }) {
  const [search, setSearch] = useState('');
  const [stage, setStage] = useState('');
  const [page, setPage] = useState(1);
  const query = useCandidates({ jobId: id, search: useDebounce(search), stage, page, limit: 10 });
  return <>
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <SearchInput value={search} placeholder="Search job applicants" onChange={(value) => { setSearch(value); setPage(1); }} />
      <Select aria-label="Filter applicants by stage" placeholder="All stages" options={stages} value={stage}
        onChange={(event) => { setStage(event.target.value); setPage(1); }} />
      {recruiter && <Button icon={Plus} onClick={onAdd}>Add candidate</Button>}
    </div>
    {query.isPending ? <Skeleton /> : query.isError ? <ErrorState error={query.error} retry={query.refetch} /> :
      <CandidateTable rows={query.data.data} pagination={query.data.pagination} setPage={setPage} hideJob />}
  </>;
}
function JobOverview({ job }) {
  const query = useAllCandidates({ jobId: job._id });
  const counts = Object.fromEntries(stages.map((stage) => [stage, query.data?.filter((candidate) => candidate.stage === stage).length ?? 0]));
  return <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(300px,.6fr)]">
    <div className="grid gap-4">
      <Section title="Job description"><p className="whitespace-pre-wrap break-words leading-6 text-muted">{job.description || 'No job description has been added.'}</p></Section>
      <Section title="Required skills"><SkillTags skills={job.skills} /></Section>
    </div>
    <div className="grid gap-4">
      <Section title="Job information"><Details entries={[
        ['Department', job.department], ['Location', job.location], ['Employment type', label(job.employmentType)], ['Created', date(job.createdAt)],
      ]} /></Section>
      <Section title="Candidate stages">{query.isPending ? <Skeleton rows={3} /> :
        query.isError ? <ErrorState error={query.error} retry={query.refetch} /> :
          <><p className="mb-3 text-sm text-muted">{query.data.length} associated applications</p><StageSummary counts={counts} jobId={job._id} /></>}</Section>
    </div>
  </div>;
}
export default function JobDetailsPage() {
  const { id } = useParams();
  const recruiter = useRecruiter();
  const [tab, setTab] = useState('overview');
  const [dialog, setDialog] = useState('');
  const query = useJob(id);
  if (query.isPending) return <Skeleton />;
  if (query.isError) return <><BackLink to="/jobs">Back to jobs</BackLink><ErrorState error={query.error} retry={query.refetch} /></>;
  const job = query.data.data;
  return <>
    <PageHeader title={job.title} actions={recruiter && <Button icon={Pencil} variant="primary" onClick={() => setDialog('job')}>Edit job</Button>}>
      <BackLink to="/jobs">Back to jobs</BackLink>
    </PageHeader>
    <div className="-mt-3 mb-5 flex flex-wrap items-center gap-3 text-xs text-muted">
      <Badge value={job.status} />{job.department && <span>{job.department}</span>}
      {job.location && <span className="flex items-center gap-1"><MapPin size={14} aria-hidden />{job.location}</span>}
      <span>{label(job.employmentType)}</span>
    </div>
    <Tabs tabs={ [['overview', 'Overview'], ['candidates', 'Candidates']] } value={tab} onChange={setTab} />
    <div role="tabpanel" id={'panel-' + tab} aria-labelledby={'tab-' + tab}>
      {tab === 'overview' ? <JobOverview job={job} /> : <JobCandidates id={id} recruiter={recruiter} onAdd={() => setDialog('candidate')} />}
    </div>
    {dialog === 'job' && <JobForm job={job} onClose={() => setDialog('')} />}
    {dialog === 'candidate' && <CandidateForm jobId={job._id} onClose={() => setDialog('')} />}
  </>;
}
