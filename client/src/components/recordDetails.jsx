import { PanelHeading } from './ui.jsx';

export function Details({ entries }) {
  return <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
    {entries.map(([name, value]) => <div className="min-w-0" key={name}>
      <dt className="text-xs font-medium text-muted">{name}</dt><dd className="mt-1 break-words font-medium">{value || 'Not provided'}</dd>
    </div>)}
  </dl>;
}
export function Section({ title, children }) {
  return <section className="surface min-w-0">
    <PanelHeading title={title} /><div className="px-5 py-4">{children}</div>
  </section>;
}
export function SkillTags({ skills }) {
  return skills?.length ? <ul className="flex flex-wrap gap-2">{skills.map((skill) =>
    <li key={skill} className="rounded-md bg-primary-50 px-2.5 py-1 text-xs font-medium text-primary-800">{skill}</li>)}</ul> :
    <p className="text-muted">No skills listed.</p>;
}
export function Tabs({ tabs, value, onChange }) {
  return <div className="mb-4 flex gap-5 border-b border-line" role="tablist" aria-label="Job sections">
    {tabs.map(([key, name], index) => <button type="button" role="tab" key={key} id={'tab-' + key} aria-controls={'panel-' + key}
      aria-selected={value === key} tabIndex={value === key ? 0 : -1}
      className={'border-b-2 px-1 pb-2.5 text-sm font-medium ' + (value === key ? 'border-primary-600 text-primary-700' : 'border-transparent text-muted hover:text-ink')}
      onClick={() => onChange(key)} onKeyDown={(event) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 :
          (index + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
        const nextKey = tabs[next][0];
        onChange(nextKey);
        document.getElementById('tab-' + nextKey)?.focus();
      }}>{name}</button>)}
  </div>;
}
