import { ArrowLeftRight, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useRecruiter } from '../context/AuthContext.jsx';
import { BackLink } from '../components/layout.jsx';
import { CandidateForm, StageDialog } from '../components/RecruitmentForms.jsx';
import { ActivityRows } from '../components/RecruitmentTables.jsx';
import { Details, Section, SkillTags } from '../components/recordDetails.jsx';
import { Avatar, Badge, Button, ConfirmDialog, ErrorState, Menu, MenuItem, Skeleton } from '../components/ui.jsx';
import { keys, useAudit, useCandidate, useSave } from '../hooks/data.js';
import { services } from '../services/index.js';
import { date, experience, notice } from '../utils/recruitment.js';

export default function CandidateDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const recruiter = useRecruiter();
  const [dialog, setDialog] = useState('');
  const query = useCandidate(id);
  const audit = useAudit({ candidateId: id, limit: 10 }, recruiter && query.isSuccess);
  const deletion = useSave((candidateId) => services.deleteCandidate(candidateId), {
    invalidate: [keys.candidates, keys.dashboard, keys.actions], success: 'Candidate deleted', onSuccess: () => navigate('/candidates', { replace: true }),
  });
  if (query.isPending) return <Skeleton />;
  if (query.isError) return <><BackLink to="/candidates">Back to candidates</BackLink><ErrorState error={query.error} retry={query.refetch} /></>;
  const candidate = query.data.data;
  return <>
    <BackLink to="/candidates">Back to candidates</BackLink>
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 items-start gap-3 sm:items-center">
        <Avatar name={candidate.name} className="size-12 text-base" />
        <div className="min-w-0"><h1 className="break-words">{candidate.name}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
            <Link to={'/jobs/' + candidate.jobId} className="text-muted hover:text-primary-700">{candidate.jobTitle ?? 'Associated job'}</Link>
            <Badge value={candidate.stage} />
          </div>
        </div>
      </div>
      {recruiter && <div className="flex flex-wrap items-center gap-2">
        <Button icon={ArrowLeftRight} onClick={() => setDialog('stage')}>Change stage</Button>
        <Button icon={Pencil} variant="primary" onClick={() => setDialog('edit')}>Edit candidate</Button>
        <Menu label="Candidate options"><MenuItem icon={Trash2} danger onClick={() => { deletion.reset(); setDialog('delete'); }}>Delete candidate</MenuItem></Menu>
      </div>}
    </div>
    <div className="grid gap-4 md:grid-cols-2">
      <Section title="Personal information"><Details entries={[
        ['Email', <a className="hover:text-primary-700" href={'mailto:' + candidate.email}>{candidate.email}</a>],
        ['Phone', candidate.phone], ['Location', candidate.location], ['Current company', candidate.currentCompany],
      ]} /></Section>
      <Section title="Application information"><Details entries={[
        ['Associated job', candidate.jobTitle], ['Experience', experience(candidate.experienceYears)],
        ['Notice period', notice(candidate.noticePeriodDays)], ['Application date', date(candidate.createdAt)],
        ['Last updated', date(candidate.updatedAt, true)],
      ]} /></Section>
      <Section title="Skills"><SkillTags skills={candidate.skills} /></Section>
      <Section title="Recruiter notes"><p className="whitespace-pre-wrap break-words text-muted">{candidate.notes || 'No notes have been recorded.'}</p></Section>
      {recruiter && <div className="md:col-span-2"><Section title="Stage history">
        {audit.isPending ? <Skeleton rows={2} /> : audit.isError ? <ErrorState error={audit.error} retry={audit.refetch} /> :
          <div className="-mx-5 -my-4"><ActivityRows events={audit.data.data} /></div>}
      </Section></div>}
    </div>
    {dialog === 'edit' && <CandidateForm candidate={candidate} onClose={() => setDialog('')} />}
    {dialog === 'stage' && <StageDialog candidate={candidate} onClose={() => setDialog('')} />}
    {dialog === 'delete' && <ConfirmDialog title={'Delete ' + candidate.name + '?'}
      description="This permanently removes the application from the hiring pipeline." confirmText="Delete candidate"
      busy={deletion.isPending} error={deletion.error} onClose={() => setDialog('')} onConfirm={() => deletion.mutate(candidate._id)} />}
  </>;
}
