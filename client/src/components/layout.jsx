import { Bot, BriefcaseBusiness, ChevronLeft, ChevronRight, ChevronDown, Files, History, Kanban,
  LayoutDashboard, LogOut, Menu as MenuIcon, PanelLeftClose, PanelLeftOpen, Users } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth, useRecruiter } from '../context/AuthContext.jsx';
import logo from '../assets/logo.svg';
import { Avatar, IconButton, Menu, MenuItem, Overlay } from './ui.jsx';
import { label } from '../utils/recruitment.js';

const groups = [
  ['Workspace', [
    ['/dashboard', 'Dashboard', LayoutDashboard], ['/jobs', 'Jobs', BriefcaseBusiness],
    ['/candidates', 'Candidates', Users], ['/pipeline', 'Hiring pipeline', Kanban],
  ]],
  ['Intelligence', [['/documents', 'Knowledge base', Files], ['/assistant', 'AI assistant', Bot]]],
  ['Administration', [['/audit-logs', 'Audit logs', History, true]]],
];
export function Brand({ collapsed = false, light = false }) {
  return <span className="inline-flex min-w-0 items-center gap-2.5">
    <img src={logo} alt="" className="size-9 shrink-0 rounded-lg" />
    {!collapsed && <span className={'whitespace-nowrap text-[17px] font-semibold tracking-tight ' + (light ? 'text-canvas' : 'text-ink')}>HireFlow AI</span>}
  </span>;
}

function UserMenu({ sidebar = false, collapsed = false }) {
  const { user, logout } = useAuth();
  return <Menu label="Account menu" align={sidebar ? 'left' : 'right'}
    triggerClass={sidebar ? 'text-sidebar-muted hover:bg-sidebar-border hover:text-white' : undefined} trigger={<>
    <Avatar name={user.name} className={sidebar ? 'size-8 bg-sidebar-border text-white' : 'size-8'} />
    {!collapsed && <span className={'hidden min-w-0 text-left sm:block ' + (sidebar ? 'text-canvas' : 'text-ink')}>
      <span className="block truncate text-xs font-medium">{user.name}</span>
      <span className={'block text-xs ' + (sidebar ? 'text-sidebar-muted' : 'text-muted')}>{label(user.role)}</span>
    </span>}
    {!collapsed && <ChevronDown size={14} className="shrink-0" aria-hidden />}
  </>}>
    <div className="break-all border-b border-line px-2.5 pb-2 pt-1">
      <p className="font-medium text-ink">{user.name}</p><p className="text-xs text-muted">{user.email}</p>
      <p className="mt-1 text-xs text-muted">{label(user.role)}</p>
    </div>
    <MenuItem icon={LogOut} onClick={logout}>Sign out</MenuItem>
  </Menu>;
}

function Sidebar({ collapsed, mobile, close, toggle }) {
  const isRecruiter = useRecruiter();
  const { user } = useAuth();
  const navigation = user.role === 'candidate' ? [['Workspace', [['/dashboard', 'Dashboard', LayoutDashboard]]]] : groups;
  return <div className={'flex min-h-0 flex-col bg-sidebar text-canvas ' + (mobile ? 'h-full' : 'h-dvh')}>
    <div className={'flex h-16 shrink-0 items-center border-b border-sidebar-border/70 ' + (collapsed ? 'justify-center' : 'justify-between px-4')}>
      <Link to="/dashboard" aria-label="HireFlow AI dashboard" onClick={close}><Brand collapsed={collapsed} light /></Link>
      {!mobile && !collapsed && <IconButton icon={PanelLeftClose} label="Collapse sidebar" onClick={toggle} className="size-8 text-sidebar-muted hover:bg-sidebar-border hover:text-white" />}
    </div>
    <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 py-5">
      {collapsed && !mobile && <IconButton icon={PanelLeftOpen} label="Expand sidebar" onClick={toggle} className="mb-5 ml-1 text-sidebar-muted hover:bg-sidebar-border hover:text-white" />}
      {navigation.map(([group, entries]) => {
        const visible = entries.filter(([, , , restricted]) => !restricted || isRecruiter);
        if (!visible.length) return null;
        return <section key={group} aria-label={group} className="mb-6 last:mb-0">
          {!collapsed && <h2 className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-[.11em] text-sidebar-muted">{group}</h2>}
          <div className="grid gap-1">{visible.map(([to, name, Icon]) =>
            <NavLink to={to} key={to} onClick={close} title={collapsed ? name : undefined} aria-label={name}
              className={({ isActive }) => 'flex min-h-10 items-center gap-3 rounded-lg text-sm font-medium transition-colors ' +
                (collapsed ? 'justify-center px-1 ' : 'px-3 ') +
                (isActive ? 'bg-primary-500/25 text-primary-100 ring-1 ring-inset ring-primary-400/20' :
                  'text-sidebar-muted hover:bg-sidebar-border/65 hover:text-white')}>
              <Icon size={18} strokeWidth={1.8} aria-hidden />{!collapsed && name}
            </NavLink>)}</div>
        </section>;
      })}
    </nav>
    <div className={'border-t border-sidebar-border/70 py-3 ' + (collapsed ? 'text-center' : 'px-3')}>
      <UserMenu sidebar collapsed={collapsed} />
    </div>
  </div>;
}

function Breadcrumbs() {
  const { pathname } = useLocation();
  const path = '/' + pathname.split('/')[1];
  const name = groups.flatMap(([, group]) => group).find(([to]) => to === path)?.[1]
    ?? (pathname === '/403' ? 'Access restricted' : 'Page not found');
  const detail = (path === '/jobs' || path === '/candidates') && pathname.split('/').filter(Boolean).length > 1;
  return <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-[13px] text-muted">
    <span className="hidden sm:inline">Workspace</span><ChevronRight size={14} className="hidden shrink-0 sm:block" aria-hidden />
    {detail ? <><Link className="hover:text-primary-700" to={path}>{name}</Link><ChevronRight size={14} aria-hidden />
      <span aria-current="page" className="truncate font-medium text-ink">{path === '/jobs' ? 'Job details' : 'Candidate profile'}</span></> :
      <span aria-current="page" className="truncate font-medium text-ink">{name}</span>}
  </nav>;
}

export default function AppShell() {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('hireflow.sidebar.collapsed') === 'true');
  const [mobile, setMobile] = useState(false);
  function toggle() {
    setCollapsed(!collapsed);
    localStorage.setItem('hireflow.sidebar.collapsed', String(!collapsed));
  }
  return <div className="min-h-dvh">
    <a href="#workspace" className="sr-only focus:not-sr-only focus:fixed focus:z-40 focus:m-3 focus:rounded focus:bg-white focus:p-3">Skip to content</a>
    <aside className={'fixed inset-y-0 left-0 z-20 hidden border-r border-sidebar-border lg:block ' + (collapsed ? 'w-[68px]' : 'w-60')}>
      <Sidebar collapsed={collapsed} toggle={toggle} />
    </aside>
    <div className={'min-w-0 ' + (collapsed ? 'lg:pl-[68px]' : 'lg:pl-60')}>
      <header className="sticky top-0 z-10 flex h-16 items-center justify-between gap-3 border-b border-line bg-white px-4 sm:px-6 xl:px-8">
        <div className="flex min-w-0 items-center gap-2">
          <IconButton icon={MenuIcon} label="Open navigation" className="lg:hidden" onClick={() => setMobile(true)} />
          <Breadcrumbs />
        </div>
        <UserMenu />
      </header>
      <main id="workspace" className="mx-auto max-w-[1600px] min-w-0 px-4 py-6 sm:px-6 xl:px-8 xl:py-7" tabIndex={-1}><Outlet /></main>
    </div>
    {mobile && <Overlay title="Navigation" onClose={() => setMobile(false)} drawer>
      <div className="-mx-5 -my-5 min-h-full sm:-mx-6">
        <Sidebar mobile close={() => setMobile(false)} />
      </div>
    </Overlay>}
  </div>;
}

export function BackLink({ to, children }) {
  return <Link to={to} className="mb-3 inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-primary-700"><ChevronLeft size={15} aria-hidden />{children}</Link>;
}
