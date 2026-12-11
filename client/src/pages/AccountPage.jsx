import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext.jsx';
import { services } from '../services/index.js';
import { useSave } from '../hooks/data.js';
import { date, label } from '../utils/recruitment.js';
import { Badge, Button, EmptyState, ErrorState, PageHeader, Pagination, Skeleton } from '../components/ui.jsx';

export default function AccountPage() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const applications = useQuery({
    queryKey: ['my-applications', user.id], queryFn: services.getMyApplications,
  });
  const jobs = useQuery({ queryKey: ['open-jobs', page], queryFn: () => services.getOpenJobs(page) });
  const apply = useSave(services.applyForJob, { invalidate: ['my-applications', 'open-jobs'], success: 'Application submitted' });
  const submitted = new Set(applications.data?.data.map(({ jobId }) => jobId));

  return <>
    <PageHeader title="Candidate dashboard" description="Explore open jobs and track your applications." />
    <section aria-labelledby="open-jobs" className="mb-8">
      <h2 id="open-jobs" className="mb-3">Open jobs</h2>
      {jobs.isPending ? <Skeleton /> : jobs.isError ? <ErrorState error={jobs.error} retry={jobs.refetch} /> :
        jobs.data.data.length ? <>
          <ul className="grid gap-3 md:grid-cols-2">
            {jobs.data.data.map((job) => <li key={job._id} className="surface flex flex-col items-start gap-3 p-4">
              <div><h3>{job.title}</h3><p className="mt-1 text-sm text-muted">
                {[job.department, job.location, job.employmentType && label(job.employmentType)].filter(Boolean).join(' · ')}
              </p></div>
              {job.description && <details className="text-sm text-muted">
                <summary className="font-medium text-primary-700">Job description</summary>
                <p className="mt-2 whitespace-pre-wrap break-words">{job.description}</p>
              </details>}
              <Button className="mt-auto" variant={submitted.has(job._id) ? 'secondary' : 'primary'}
                busy={apply.isPending && apply.variables === job._id}
                disabled={apply.isPending || !applications.isSuccess || submitted.has(job._id)}
                onClick={() => apply.mutate(job._id)}>{submitted.has(job._id) ? 'Applied' : 'Apply'}</Button>
            </li>)}
          </ul>
          {jobs.data.pagination.totalPages > 1 && <Pagination {...jobs.data.pagination} setPage={setPage} />}
        </> : <div className="surface"><EmptyState title="No open jobs right now" /></div>}
    </section>
    <section aria-labelledby="my-applications">
      <h2 id="my-applications" className="mb-3">My applications</h2>
      {applications.isPending ? <Skeleton /> : applications.isError ? <ErrorState error={applications.error} retry={applications.refetch} /> :
        applications.data.data.length ? <ul className="surface divide-y divide-line">
          {applications.data.data.map((application) => <li key={application._id} className="flex flex-wrap items-center justify-between gap-2 p-4">
            <div><p className="font-medium">{application.jobTitle ?? 'Job application'}</p>
              <p className="text-xs text-muted">{date(application.createdAt)}</p></div>
            <Badge value={application.stage} />
          </li>)}
        </ul> : <div className="surface"><EmptyState title="No applications yet" description="Apply to an open job to track it here." /></div>}
    </section>
  </>;
}
