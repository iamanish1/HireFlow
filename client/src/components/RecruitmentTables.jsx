import { ArrowLeftRight, ExternalLink, Pencil, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Avatar, Badge, DataTable, EmptyState, Menu, MenuItem } from './ui.jsx';
import { date, experience, label, notice } from '../utils/recruitment.js';

const recordLink = 'font-medium text-ink hover:text-primary-700 hover:underline';
export function JobTable({ result, setPage, actions }) {
  const columns = [
    { key: 'title', title: 'Job title', render: (job) => <Link className={recordLink} to={'/jobs/' + job._id}>{job.title}</Link> },
    { key: 'department', title: 'Department' }, { key: 'location', title: 'Location' },
    { key: 'employmentType', title: 'Type', render: (job) => label(job.employmentType) },
    { key: 'status', title: 'Status', render: (job) => <Badge value={job.status} /> },
    { key: 'createdAt', title: 'Created', render: (job) => <span className="whitespace-nowrap text-muted">{date(job.createdAt)}</span> },
    { key: 'actions', title: 'Actions', render: (job) => <Menu label={'Actions for ' + job.title}>
      <MenuItem icon={ExternalLink} to={'/jobs/' + job._id}>View details</MenuItem>
      {actions && <><MenuItem icon={Pencil} onClick={() => actions.edit(job)}>Edit job</MenuItem>
        <MenuItem icon={Trash2} danger onClick={() => actions.remove(job)}>Delete job</MenuItem></>}
    </Menu> },
  ];
  return <DataTable name="Jobs" rows={result.data} pagination={result.pagination} setPage={setPage} columns={columns}
    empty={<EmptyState title="No jobs found" description="Try a different search or clear your filters." />} />;
}
export function CandidateTable({ rows, pagination, setPage, actions, compact = false, hideJob = false }) {
  const columns = [
    { key: 'name', title: 'Candidate', render: (candidate) => <div className="flex min-w-32 items-center gap-2.5">
      <Avatar name={candidate.name} className="size-8" /><div>
        <Link className={recordLink} to={'/candidates/' + candidate._id}>{candidate.name}</Link>
        {!compact && <p className="mt-0.5 text-xs text-muted">{candidate.email}</p>}
      </div>
    </div> },
    ...(!hideJob ? [{ key: 'jobTitle', title: 'Applied role' }] : []),
    { key: 'experienceYears', title: 'Experience', render: (candidate) => <span className="whitespace-nowrap">{experience(candidate.experienceYears)}</span> },
    { key: 'noticePeriodDays', title: 'Notice period', render: (candidate) => <span className="whitespace-nowrap">{notice(candidate.noticePeriodDays)}</span> },
    { key: 'stage', title: 'Stage', render: ({ stage }) => <Badge value={stage} /> },
    { key: 'createdAt', title: 'Added', render: ({ createdAt }) => <span className="whitespace-nowrap text-muted">{date(createdAt)}</span> },
    ...(!compact ? [{ key: 'actions', title: 'Actions', render: (candidate) => <Menu label={'Actions for ' + candidate.name}>
      <MenuItem icon={ExternalLink} to={'/candidates/' + candidate._id}>View profile</MenuItem>
      {actions && <><MenuItem icon={Pencil} onClick={() => actions.edit(candidate)}>Edit candidate</MenuItem>
        <MenuItem icon={ArrowLeftRight} onClick={() => actions.stage(candidate)}>Change stage</MenuItem>
        <MenuItem icon={Trash2} danger onClick={() => actions.remove(candidate)}>Delete candidate</MenuItem></>}
    </Menu> }] : []),
  ];
  return <DataTable name={compact ? 'Recent candidates' : 'Candidates'} rows={rows} pagination={pagination} setPage={setPage}
    columns={columns} empty={<EmptyState title="No candidates found" description="Try clearing filters or adding an application." />} />;
}
export function ActivityRows({ events }) {
  if (!events.length) return <EmptyState title="No stage changes yet" description="Manual and approved AI stage changes appear here." />;
  return <ul className="divide-y divide-line">
    {events.map((event) => <li key={event._id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3.5">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary-50 text-primary-700"><ArrowLeftRight size={15} aria-hidden /></span>
      <div className="min-w-0 flex-1">
        <Link to={'/candidates/' + event.candidateId} className={recordLink}>{event.candidateName || 'Candidate record'}</Link>
        <p className="mt-0.5 text-xs text-muted">{label(event.before.stage)} to {label(event.after.stage)} · {date(event.timestamp, true)}</p>
      </div>
      <Badge value={event.source}>{event.source === 'ai' ? 'AI-assisted' : 'Manual'}</Badge>
    </li>)}
  </ul>;
}
export function StageSummary({ counts, link = true, jobId }) {
  const max = Math.max(1, ...Object.values(counts));
  return <div className="grid gap-3.5">
    {Object.entries(counts).map(([stage, count], index) => {
      const shades = ['bg-primary-300', 'bg-primary-400', 'bg-primary-500', 'bg-primary-600', 'bg-primary-700', 'bg-primary-800'];
      const params = new URLSearchParams({ stage, ...(jobId && { jobId }) });
      const content = <>
        <div className="mb-1.5 flex items-baseline justify-between gap-2"><span className="text-[13px] font-medium">{label(stage)}</span>
          <span className="text-xs font-semibold tabular-nums">{count}</span></div>
        <div className="h-1.5 overflow-hidden rounded-full bg-subtle" aria-hidden><div className={'h-full rounded-full ' + shades[index % shades.length]}
          style={{ width: (count / max * 100) + '%' }} /></div>
      </>;
      return link ? <Link key={stage} to={'/candidates?' + params} className="block rounded-sm hover:text-primary-700">{content}</Link> :
        <div key={stage}>{content}</div>;
    })}
  </div>;
}
