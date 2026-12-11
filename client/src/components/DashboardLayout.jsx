import { LayoutDashboard, Workflow } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';

export default function DashboardLayout() {
  return (
    <div className="min-h-screen bg-canvas text-slate-900 md:grid md:grid-cols-[15rem_1fr]">
      <aside className="bg-sidebar p-5 text-white md:min-h-screen">
        <Link to="/" className="flex items-center gap-3 rounded-xl font-semibold">
          <span className="grid size-9 place-items-center rounded-xl bg-primary">
            <Workflow size={20} aria-hidden="true" />
          </span>
          HireFlow AI
        </Link>
        <nav aria-label="Main navigation" className="mt-5 md:mt-10">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                isActive ? 'bg-primary/20 text-indigo-100' : 'text-slate-300 hover:bg-white/10'
              }`
            }
          >
            <LayoutDashboard size={18} aria-hidden="true" />
            Overview
          </NavLink>
        </nav>
      </aside>
      <main className="px-6 py-10 sm:px-10">
        <div className="mx-auto max-w-5xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
