import { History } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Button, DataTable, EmptyState, ErrorState, PageHeader, SearchInput, Select, Skeleton } from '../components/ui.jsx';
import { useAudit, useDebounce } from '../hooks/data.js';
import { isMock } from '../services/session.js';
import { date, label } from '../utils/recruitment.js';

const columns = [
  { key: 'timestamp', title: 'Timestamp', render: ({ timestamp }) => <span className="whitespace-nowrap tabular-nums">{date(timestamp, true)}</span> },
  { key: 'userName', title: 'User', render: (event) => event.userName || <span className="text-xs text-muted" title={event.userId}>{event.userId?.slice(-8) ?? '—'}</span> },
  { key: 'candidateName', title: 'Candidate', render: (event) => <Link to={'/candidates/' + event.candidateId} className="font-medium hover:text-primary-700 hover:underline">
    {event.candidateName ?? 'Candidate ' + event.candidateId?.slice(-8)}</Link> },
  { key: 'actionType', title: 'Action', render: (event) => event.actionType === 'update_candidate_stage' ? 'Stage updated' : label(event.actionType) },
  { key: 'before', title: 'Previous stage', render: ({ before }) => <Badge value={before.stage} /> },
  { key: 'after', title: 'New stage', render: ({ after }) => <Badge value={after.stage} /> },
  { key: 'source', title: 'Source', render: ({ source }) => <Badge value={source}>{source === 'ai' ? 'AI-assisted' : 'Manual'}</Badge> },
];

export default function AuditLogsPage() {
  const [search, setSearch] = useState('');
  const [source, setSource] = useState('');
  const [page, setPage] = useState(1);
  const query = useAudit({ page, limit: 10, search: useDebounce(search), source });
  return <>
    <PageHeader title="Audit logs" description="Review recruitment changes and AI-assisted actions." />
    <div className="mb-3 flex flex-wrap items-center gap-2">
      {isMock && <div className="min-w-48 flex-1 sm:max-w-sm"><SearchInput value={search} placeholder="Search candidate, user or action"
        onChange={(value) => { setSearch(value); setPage(1); }} /></div>}
      <Select aria-label="Filter by activity source" placeholder="All sources"
        options={[{ value: 'manual', text: 'Manual' }, { value: 'ai', text: 'AI-assisted' }]} value={source}
        onChange={(event) => { setSource(event.target.value); setPage(1); }} />
      {(search || source) && <Button variant="ghost" onClick={() => { setSearch(''); setSource(''); setPage(1); }}>Clear filters</Button>}
    </div>
    {query.isPending ? <Skeleton /> : query.isError ? <ErrorState error={query.error} retry={query.refetch} /> :
      <DataTable name="Recruitment audit log" columns={columns} rows={query.data.data} pagination={query.data.pagination} setPage={setPage}
        empty={<EmptyState icon={History} title="No activity found" description="Stage changes appear after they are saved or approved." />} />}
  </>;
}
