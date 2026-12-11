import { useQuery } from '@tanstack/react-query';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { services } from '../services/index.js';
import { date } from '../utils/recruitment.js';
import { Brand } from '../components/layout.jsx';
import { Badge, Button, EmptyState, ErrorState, Skeleton } from '../components/ui.jsx';

export default function AccountPage() {
  const { user, logout } = useAuth();
  const candidate = user.role === 'candidate';
  const applications = useQuery({
    queryKey: ['my-applications', user.id],
    queryFn: services.getMyApplications,
    enabled: candidate,
  });
  if (!candidate && !user.pendingApproval) return <Navigate to="/dashboard" replace />;
  return <div className="mx-auto max-w-3xl px-5 py-6">
    <header className="mb-8 flex items-center justify-between gap-3"><Brand /><Button onClick={logout}>Sign out</Button></header>
    <main>
      <h1>{candidate ? 'My applications' : 'Recruiter approval pending'}</h1>
      <p className="mt-2 text-muted">{candidate ? user.email : 'Your account is ready. A workspace administrator needs to approve recruiter access. Sign in again after approval.'}</p>
      {candidate && <section className="mt-6">
        {applications.isPending ? <Skeleton /> : applications.isError ? <ErrorState error={applications.error} retry={applications.refetch} /> :
          applications.data.data.length ? <ul className="surface divide-y divide-line">
            {applications.data.data.map((application) => <li key={application._id} className="flex flex-wrap items-center justify-between gap-2 p-4">
              <div><p className="font-medium">{application.jobTitle ?? 'Job application'}</p>
                <p className="text-xs text-muted">{date(application.createdAt)}</p></div>
              <Badge value={application.stage} />
            </li>)}
          </ul> : <div className="surface"><EmptyState title="No applications linked yet"
            description="Applications appear here once a workspace administrator links them to your account." /></div>}
      </section>}
    </main>
  </div>;
}
