import { Activity } from 'lucide-react';
import { useApiHealth } from '../hooks/useApiHealth.js';

export default function DashboardPage() {
  const status = useApiHealth();

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Overview</h1>
      <section
        aria-labelledby="api-status"
        className="mt-8 flex max-w-md items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-indigo-50 text-primary">
          <Activity size={22} aria-hidden="true" />
        </span>
        <div>
          <h2 id="api-status" className="font-semibold">API connection</h2>
          <p role="status" className="mt-1 text-sm text-slate-600">{status}</p>
        </div>
      </section>
    </>
  );
}
