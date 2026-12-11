import { AlertCircle, ArrowLeft, ArrowRight, Check, ChevronDown, Inbox, LoaderCircle, MoreHorizontal,
  Search, X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import { Link } from 'react-router-dom';
import { errorText, initials, label } from '../utils/recruitment.js';

const variants = {
  primary: 'border-transparent bg-primary-600 text-white hover:bg-primary-700',
  secondary: 'border-line bg-white text-ink hover:bg-subtle',
  outline: 'border-primary-200 bg-white text-primary-700 hover:bg-primary-50',
  ghost: 'border-transparent bg-transparent text-ink hover:bg-subtle',
  danger: 'border-transparent bg-danger text-white hover:bg-red-700',
};
export function buttonClass(variant = 'secondary', className = '') {
  return 'inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium leading-5 transition-colors disabled:cursor-not-allowed disabled:opacity-50 ' +
    variants[variant] + ' ' + className;
}
export function Button({ variant, busy, icon: Icon, children, className, type = 'button', disabled, ...props }) {
  return <button type={type} className={buttonClass(variant, className)} disabled={disabled || busy} aria-busy={busy || undefined} {...props}>
    {busy ? <LoaderCircle size={16} className="animate-spin" aria-hidden /> : Icon && <Icon size={16} aria-hidden />}
    {children}
  </button>;
}
export function IconButton({ icon: Icon, label: name, className = '', ...props }) {
  return <button type="button" title={name} aria-label={name}
    className={'inline-grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-subtle hover:text-ink disabled:opacity-50 ' + className} {...props}>
    <Icon size={17} aria-hidden />
  </button>;
}
export function Avatar({ name, className = '' }) {
  return <span aria-hidden className={'inline-grid size-9 shrink-0 place-items-center rounded-full bg-primary-50 text-xs font-semibold text-primary-800 ' + className}>{initials(name)}</span>;
}
const statuses = {
  applied: 'bg-subtle text-slate-700', screening: 'bg-primary-50 text-primary-700',
  interview: 'bg-primary-100 text-primary-800', offer: 'bg-primary-200 text-primary-900',
  hired: 'bg-success-bg text-success', rejected: 'bg-danger-bg text-danger',
  open: 'bg-success-bg text-success', closed: 'bg-subtle text-slate-700', draft: 'bg-warning-bg text-warning',
  manual: 'bg-subtle text-slate-700', ai: 'bg-primary-50 text-primary-700',
};
export function Badge({ value, children }) {
  return <span className={'inline-flex w-fit items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap ' + (statuses[value] ?? 'bg-subtle text-slate-700')}>
    {value && <span aria-hidden className="size-1.5 rounded-full bg-current" />}{children ?? label(value)}
  </span>;
}

export function PageHeader({ title, description, actions, children }) {
  return <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
    <div className="min-w-0">{children}<h1>{title}</h1>{description && <p className="mt-1.5 text-muted">{description}</p>}</div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>;
}
export function PanelHeading({ title, description, action }) {
  return <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
    <div><h2 className="text-base">{title}</h2>{description && <p className="mt-1 text-xs text-muted">{description}</p>}</div>{action}
  </div>;
}
export function Field({ label: name, error, hint, required, children }) {
  const id = useId();
  return <div className="grid min-w-0 gap-1.5">
    <label htmlFor={id} className="text-[13px] font-medium">{name}{required && <span className="ml-1 text-danger" aria-hidden>*</span>}</label>
    {children({ id, 'aria-invalid': !!error || undefined, 'aria-describedby': error || hint ? id + '-hint' : undefined, 'aria-required': required || undefined })}
    {(error || hint) && <p id={id + '-hint'} className={'text-xs ' + (error ? 'text-danger' : 'text-muted')}>{error ?? hint}</p>}
  </div>;
}
export function Select({ options, placeholder, className = '', ...props }) {
  return <div className={'relative min-w-0 ' + className}>
    <select className="control appearance-none pr-8" {...props}>
      {placeholder && <option value="">{placeholder}</option>}
      {options.map((option) => {
        const { value, text } = typeof option === 'string' ? { value: option, text: label(option) } : option;
        return <option key={value} value={value}>{text}</option>;
      })}
    </select>
    <ChevronDown size={15} className="pointer-events-none absolute right-3 top-3.5 text-muted" aria-hidden />
  </div>;
}
export function SearchInput({ value, onChange, placeholder = 'Search' }) {
  return <div className="relative min-w-40 flex-1">
    <Search size={17} aria-hidden className="pointer-events-none absolute left-3 top-3 text-muted" />
    <input type="search" className="control pl-9" aria-label={placeholder} placeholder={placeholder} value={value} maxLength={100}
      onChange={(event) => onChange(event.target.value)} />
  </div>;
}
export function EmptyState({ title, description, icon: Icon = Inbox, action }) {
  return <div className="flex flex-col items-center justify-center px-5 py-12 text-center">
    <span className="mb-3 grid size-10 place-items-center rounded-lg bg-subtle text-muted"><Icon size={19} aria-hidden /></span>
    <h3>{title}</h3>{description && <p className="mt-1 max-w-sm text-muted">{description}</p>}{action && <div className="mt-4">{action}</div>}
  </div>;
}
export function ErrorState({ error, retry, title = 'We couldn’t load this data' }) {
  return <div className="surface"><EmptyState icon={AlertCircle} title={error?.status === 404 ? 'Record not found' : title}
    description={errorText(error)} action={retry && error?.status !== 404 && <Button onClick={retry}>Try again</Button>} /></div>;
}
export function Skeleton({ rows = 5, label: name = 'Loading data' }) {
  return <div className="surface p-5" role="status" aria-label={name}>
    {Array.from({ length: rows }, (_, index) => <div key={index} className="flex animate-pulse items-center gap-4 border-b border-line py-4 last:border-0">
      <div className="h-4 w-1/3 rounded bg-subtle" /><div className="h-4 w-1/5 rounded bg-subtle" /><div className="ml-auto h-4 w-16 rounded bg-subtle" />
    </div>)}
  </div>;
}
export function DataTable({ columns, rows, name, empty, pagination, setPage }) {
  return <div className="surface min-w-0">
    {rows.length ? <div className="overflow-x-auto" role="region" aria-label={name} tabIndex={0}>
      <table aria-label={name} className="table-body w-full min-w-[640px] text-left text-[13px]">
        <thead className="border-b border-line bg-canvas text-xs font-medium text-muted"><tr>
          {columns.map(({ key, title }) => <th scope="col" key={key} className="whitespace-nowrap px-4 py-3.5 first:pl-5 last:pr-5">{title}</th>)}
        </tr></thead>
        <tbody className="divide-y divide-line">{rows.map((row) => <tr key={row._id ?? row.id}>
          {columns.map(({ key, render }) => <td key={key} className="h-14 px-4 py-2 first:pl-5 last:pr-5">{render ? render(row) : row[key] || '—'}</td>)}
        </tr>)}</tbody>
      </table>
    </div> : empty ?? <EmptyState title="No results" />}
    {pagination && <Pagination {...pagination} setPage={setPage} />}
  </div>;
}
export function Pagination({ page, limit, total, totalPages, setPage }) {
  return <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3 text-xs text-muted">
    <span>{total ? 'Showing ' + ((page - 1) * limit + 1) + '–' + Math.min(total, page * limit) + ' of ' + total : '0 results'}</span>
    <div className="flex items-center gap-2">
      <IconButton icon={ArrowLeft} label="Previous page" disabled={page <= 1} onClick={() => setPage(page - 1)} />
      <span className="tabular-nums">Page {page} of {Math.max(totalPages, 1)}</span>
      <IconButton icon={ArrowRight} label="Next page" disabled={page >= totalPages} onClick={() => setPage(page + 1)} />
    </div>
  </div>;
}
export function Menu({ label: name = 'More options', trigger, children, align = 'right', triggerClass = '' }) {
  const details = useRef(null);
  useEffect(() => {
    function dismiss(event) {
      if (!details.current?.contains(event.target)) details.current?.removeAttribute('open');
    }
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, []);
  function position(event) {
    const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
    const element = details.current;
    element.style.setProperty('--menu-left', Math.max(8, Math.min(window.innerWidth - 204, align === 'right' ? right - 196 : left)) + 'px');
    const above = window.innerHeight - bottom < 190;
    element.style.setProperty('--menu-top', above ? 'auto' : bottom + 5 + 'px');
    element.style.setProperty('--menu-bottom', above ? window.innerHeight - top + 5 + 'px' : 'auto');
  }
  return <details ref={details} className="inline-block" onKeyDown={(event) => {
    if (event.key === 'Escape') {
      details.current.open = false;
      details.current.querySelector('summary')?.focus();
    }
  }}>
    <summary role="button" onClick={position} className={'flex list-none items-center gap-2 rounded-lg p-2 [&::-webkit-details-marker]:hidden ' +
      (triggerClass || 'text-muted hover:bg-subtle hover:text-ink')} aria-label={name}>
      {trigger ?? <MoreHorizontal size={18} aria-hidden />}
    </summary>
    <div className="fixed z-30 grid w-[196px] gap-1 rounded-lg border border-line bg-white p-1.5 shadow-lg"
      style={{ left: 'var(--menu-left)', top: 'var(--menu-top)', bottom: 'var(--menu-bottom)' }}
      onClick={() => { details.current.open = false; }}>{children}</div>
  </details>;
}
export function MenuItem({ to, onClick, icon: Icon, children, danger }) {
  const classes = 'flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm hover:bg-subtle ' + (danger ? 'text-danger' : 'text-ink');
  const contents = <>{Icon && <Icon size={15} aria-hidden />}{children}</>;
  return to ? <Link to={to} className={classes}>{contents}</Link> : <button type="button" onClick={onClick} className={classes}>{contents}</button>;
}

export function Overlay({ title, description, drawer, onClose, children, footer, busy, wide }) {
  const ref = useRef(null);
  const id = useId();
  useEffect(() => {
    const element = ref.current;
    const previous = document.activeElement;
    element.showModal();
    return () => { element.close(); previous?.focus(); };
  }, []);
  return <dialog ref={ref} aria-labelledby={id} aria-describedby={description ? id + '-description' : undefined}
    className={'dialog-backdrop fixed max-h-[min(760px,calc(100dvh-24px))] w-[calc(100%-24px)] rounded-xl border-0 bg-white p-0 text-ink shadow-xl ' +
      (drawer ? 'inset-y-0 right-0 left-auto m-0 h-dvh max-h-dvh w-full max-w-[540px] rounded-none sm:rounded-l-xl' :
        'inset-0 m-auto ' + (wide ? 'max-w-[720px]' : 'max-w-[520px]'))}
    onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}>
    <div className={'flex min-h-0 flex-col ' + (drawer ? 'h-full' : 'max-h-[min(760px,calc(100dvh-24px))]')}>
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
        <div><h2 id={id}>{title}</h2>{description && <p id={id + '-description'} className="mt-1 text-muted">{description}</p>}</div>
        <IconButton icon={X} label="Close dialog" onClick={onClose} disabled={busy} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
      {footer && <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-line bg-white px-5 py-4 sm:px-6">{footer}</div>}
    </div>
  </dialog>;
}
export function ConfirmDialog({ title, description, confirmText, onClose, onConfirm, busy, error }) {
  return <Overlay title={title} onClose={onClose} busy={busy} footer={<><Button onClick={onClose} disabled={busy}>Cancel</Button>
    <Button variant="danger" busy={busy} onClick={onConfirm}>{confirmText}</Button></>}>
    <p className="text-muted">{description}</p>{error && <p role="alert" className="mt-4 rounded-lg bg-danger-bg p-3 text-danger">{errorText(error)}</p>}
  </Overlay>;
}

export function CheckNote({ children }) {
  return <p className="flex items-start gap-2 rounded-lg bg-success-bg p-3 text-success"><Check size={16} className="mt-0.5 shrink-0" aria-hidden />{children}</p>;
}
