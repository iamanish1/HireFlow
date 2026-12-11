import { lazy, Suspense } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth, useRecruiter } from './context/AuthContext.jsx';
import AppShell from './components/layout.jsx';
import { Button, ErrorState, Skeleton } from './components/ui.jsx';
import LoginPage from './pages/LoginPage.jsx';
import AccountPage from './pages/AccountPage.jsx';
import NotFoundPage, { UnauthorizedPage } from './pages/NotFoundPage.jsx';

const DashboardPage = lazy(() => import('./pages/DashboardPage.jsx'));
const JobsPage = lazy(() => import('./pages/JobsPage.jsx'));
const JobDetailsPage = lazy(() => import('./pages/JobDetailsPage.jsx'));
const CandidatesPage = lazy(() => import('./pages/CandidatesPage.jsx'));
const CandidateDetailsPage = lazy(() => import('./pages/CandidateDetailsPage.jsx'));
const PipelinePage = lazy(() => import('./pages/PipelinePage.jsx'));
const DocumentsPage = lazy(() => import('./pages/DocumentsPage.jsx'));
const AssistantPage = lazy(() => import('./pages/AssistantPage.jsx'));
const AuditLogsPage = lazy(() => import('./pages/AuditLogsPage.jsx'));

export function ProtectedRoute() {
  const { user, restoring, restoreError, retrySession, logout } = useAuth();
  const location = useLocation();
  if (restoring) return <div className="mx-auto max-w-2xl p-8"><Skeleton label="Restoring session" /></div>;
  if (restoreError) return <div className="mx-auto max-w-2xl space-y-3 p-8">
    <ErrorState error={restoreError} retry={retrySession} /><Button onClick={logout}>Clear session</Button>
  </div>;
  return user ? <Outlet /> : <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
}
export function RoleProtectedRoute() {
  return useRecruiter() ? <Outlet /> : <Navigate to="/403" replace />;
}
function WorkspaceRoute() {
  const { user } = useAuth();
  return user.role === 'candidate' ? <Navigate to="/dashboard" replace /> : <Outlet />;
}

function DashboardRoute() {
  return useAuth().user.role === 'candidate' ? <AccountPage /> : <DashboardPage />;
}

export default function App() {
  return <Suspense fallback={<div className="mx-auto max-w-4xl p-6"><Skeleton /></div>}><Routes>
    <Route path="/login" element={<LoginPage />} />
    <Route element={<ProtectedRoute />}>
      <Route element={<AppShell />}>
      <Route index element={<Navigate to="/dashboard" replace />} />
      <Route path="dashboard" element={<DashboardRoute />} />
      <Route path="account" element={<Navigate to="/dashboard" replace />} />
      <Route element={<WorkspaceRoute />}>
      <Route path="jobs" element={<JobsPage />} />
      <Route path="jobs/:id" element={<JobDetailsPage />} />
      <Route path="candidates" element={<CandidatesPage />} />
      <Route path="candidates/:id" element={<CandidateDetailsPage />} />
      <Route path="pipeline" element={<PipelinePage />} />
      <Route path="documents" element={<DocumentsPage />} />
      <Route path="assistant" element={<AssistantPage />} />
      <Route element={<RoleProtectedRoute />}><Route path="audit-logs" element={<AuditLogsPage />} /></Route>
      <Route path="403" element={<UnauthorizedPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Route></Route></Route>
  </Routes></Suspense>;
}
