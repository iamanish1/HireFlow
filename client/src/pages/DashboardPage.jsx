import { ArrowRight, BriefcaseBusiness, CalendarDays, FileUp, FolderOpen, Plus, UserRoundCheck, UserRoundPlus, Users } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ActivityRows, CandidateTable, StageSummary } from '../components/RecruitmentTables.jsx';
import { CandidateForm, JobForm } from '../components/RecruitmentForms.jsx';
import { CSVImportDialog } from '../components/uploads.jsx';
import { Button, EmptyState, ErrorState, PageHeader, PanelHeading, Skeleton } from '../components/ui.jsx';
import { useRecruiter } from '../context/AuthContext.jsx';
import { useDashboard } from '../hooks/data.js';

const metrics = [
  ['Total jobs', 'totalJobs', BriefcaseBusiness, '/jobs'],
  ['Open jobs', 'openJobs', FolderOpen, '/jobs?status=open'],
  ['Total candidates', 'totalCandidates', Users, '/candidates'],
  ['Interviews', 'interviews', CalendarDays, '/candidates?stage=interview'],
  ['Hired candidates', 'hired', UserRoundCheck, '/candidates?stage=hired'],
];
function StatCard({ metric, value }) {
  const [name, , Icon, path] = metric;
  return <Link to={path} className="surface group flex min-w-0 flex-col px-4 py-4 hover:border-primary-300 sm:px-5">
    <div className="flex items-center justify-between gap-2">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary-50 text-primary-700"><Icon size={17} strokeWidth={1.8} aria-hidden /></span>
      <ArrowRight size={15} aria-hidden className="text-muted group-hover:text-primary-700" />
    </div>
    <span className="mt-3 text-xs font-medium text-muted">{name}</span>
    <span className="mt-1 text-[29px] font-semibold leading-none tracking-tight tabular-nums">{value}</span>
  </Link>;
}
function ViewLink({ to, children }) {
  return <Link to={to} className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-primary-700 hover:underline">{children}<ArrowRight size={14} aria-hidden /></Link>;
}
export default function DashboardPage() {
  const recruiter = useRecruiter();
  const [dialog, setDialog] = useState('');
  const dashboard = useDashboard();
  const data = dashboard.data?.data;
  const close = () => setDialog('');
  return <>
    <PageHeader title="Recruitment overview" description="Monitor your hiring activity and candidate pipeline."
      actions={recruiter && <>
        <Button icon={FileUp} onClick={() => setDialog('csv')}>Import CSV</Button>
        <Button icon={UserRoundPlus} onClick={() => setDialog('candidate')}>Add candidate</Button>
        <Button icon={Plus} variant="primary" onClick={() => setDialog('job')}>Create job</Button>
      </>} />
    {dashboard.isPending ? <Skeleton label="Loading dashboard" rows={8} /> : dashboard.isError ?
      <ErrorState error={dashboard.error} retry={dashboard.refetch} /> : <>
        <section aria-label="Recruitment statistics" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {metrics.map((metric) => <StatCard key={metric[1]} metric={metric} value={data[metric[1]]} />)}
        </section>
        {!data.totalJobs && !data.totalCandidates && <div className="surface mt-5"><EmptyState title="Your workspace is ready"
          description="Create a job opening to start tracking applications and hiring activity."
          action={recruiter && <Button variant="primary" onClick={() => setDialog('job')}>Create job</Button>} /></div>}
        <div className="mt-5 grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(255px,.35fr)]">
          <section className="surface min-w-0" aria-label="Recent candidates">
            <PanelHeading title="Recent candidates" description="Latest applications added to the workspace."
              action={<ViewLink to="/candidates">View all candidates</ViewLink>} />
            <div className="[&>.surface]:rounded-none [&>.surface]:border-0"><CandidateTable compact rows={data.recentCandidates} /></div>
          </section>
          <section className="surface min-w-0" aria-label="Hiring pipeline summary">
            <PanelHeading title="Hiring pipeline" description="Applications by current stage." action={<ViewLink to="/pipeline">Board</ViewLink>} />
            <div className="px-5 py-4"><StageSummary counts={data.stageCounts} /></div>
          </section>
        </div>
        {recruiter && <section className="surface mt-5">
          <PanelHeading title="Recent activity" description="Latest recorded hiring stage changes." action={<ViewLink to="/audit-logs">Audit logs</ViewLink>} />
          <ActivityRows events={data.recentActivity} />
        </section>}
      </>}
    {dialog === 'job' && <JobForm onClose={close} />}
    {dialog === 'candidate' && <CandidateForm onClose={close} />}
    {dialog === 'csv' && <CSVImportDialog onClose={close} />}
  </>;
}
