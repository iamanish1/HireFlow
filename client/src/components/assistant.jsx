import { ArrowRight, BarChart3, Bot, BriefcaseBusiness, Check, Clock3, FileText, ShieldCheck, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import DocumentPreview from './DocumentPreview.jsx';
import { Badge, Button, Overlay, buttonClass } from './ui.jsx';
import { useRecruiter } from '../context/AuthContext.jsx';
import { keys, useAction, useSave } from '../hooks/data.js';
import { services } from '../services/index.js';
import { date, errorText, label } from '../utils/recruitment.js';

const sourceIcons = { candidate: UserRound, job: BriefcaseBusiness, document: FileText, pipeline: BarChart3 };
const validRecordId = (value) => /^[a-f\d]{24}$/i.test(value ?? '');

export function SourceCard({ source, index, onOpen }) {
  const Icon = sourceIcons[source.type] ?? FileText;
  return <button type="button" className="surface min-w-0 p-3 text-left hover:border-primary-300 hover:bg-primary-50/30" onClick={() => onOpen(source)}>
    <span className="mb-1.5 flex items-center gap-2 text-xs text-muted">
      <Icon size={15} className="text-primary-700" aria-hidden />{label(source.type)} · {index + 1}
    </span>
    <span className="block truncate text-[13px] font-semibold">{source.label}</span>
    <span className="mt-1 line-clamp-2 block text-xs leading-5 text-muted">{source.excerpt}</span>
    {(source.chunkId || source.pageNumber != null) && <span className="mt-1.5 block text-[11px] text-primary-700">
      {[source.chunkId, source.pageNumber != null && 'Page ' + source.pageNumber].filter(Boolean).join(' · ')}
    </span>}
  </button>;
}

export function SourcePreview({ source, onClose }) {
  const valid = validRecordId(source.recordId);
  if (source.type === 'document' && valid) return <DocumentPreview id={source.recordId} source={source} onClose={onClose} />;
  const route = valid && (source.type === 'candidate' ? '/candidates/' + source.recordId :
    source.type === 'job' ? '/jobs/' + source.recordId : null);
  const pipeline = source.type === 'pipeline' ? '/pipeline' + (valid ? '?jobId=' + source.recordId : '') : null;
  return <Overlay title={source.label} description={label(source.type) + ' source'} drawer onClose={onClose}
    footer={(route || pipeline) && <Link onClick={onClose} className={buttonClass('primary')} to={route || pipeline}>
      {source.type === 'candidate' ? 'Open candidate' : source.type === 'job' ? 'Open job' : 'Open pipeline'} <ArrowRight size={15} />
    </Link>}>
    <p className="whitespace-pre-wrap break-words leading-6">{source.excerpt}</p>
    {source.recordId && <p className="mt-4 break-all text-xs text-muted">Record {source.recordId}</p>}
  </Overlay>;
}

export function AnswerMarkdown({ answer, sources, onOpen }) {
  const markdown = answer.replace(/\[(\d+)\](?!\()/g, (match, raw) => {
    const index = Number(raw) - 1;
    return sources[index] ? '[' + raw + '](#citation-' + raw + ')' : match;
  });
  return <div className="chat-prose break-words text-sm leading-6">
    <ReactMarkdown skipHtml remarkPlugins={[remarkGfm]} components={{
      table: ({ node, ...props }) => <div className="overflow-x-auto"><table {...props} /></div>,
      a: ({ href, children }) => {
        const number = /^#citation-(\d+)$/.exec(href ?? '');
        const source = number && sources[Number(number[1]) - 1];
        return source ? <button type="button" title={source.label}
          className="mx-0.5 rounded bg-primary-50 px-1.5 text-xs font-semibold text-primary-800 hover:bg-primary-100"
          aria-label={'Open citation ' + number[1] + ': ' + source.label} onClick={() => onOpen(source)}>{children}</button> : <span>{children}</span>;
      },
      img: () => null,
    }}>{markdown}</ReactMarkdown>
  </div>;
}

const statusText = {
  approved: 'Change approved', rejected: 'Change rejected', expired: 'Action expired', failed: 'Proposal is stale',
};
export function ActionApprovalCard({ initial, onResolved }) {
  const recruiter = useRecruiter();
  const cache = useQueryClient();
  const actionQuery = useAction(initial.id);
  const action = actionQuery.data?.data ?? initial;
  const [needsStatus, setNeedsStatus] = useState(false);
  const { refetch } = actionQuery;
  const status = action.status;
  useEffect(() => {
    if (status !== 'pending') return;
    const timer = setTimeout(() => { void refetch({ cancelRefetch: false }); },
      Math.max(0, Date.parse(action.expiresAt) - Date.now()));
    return () => clearTimeout(timer);
  }, [action.expiresAt, status, refetch]);
  async function refreshStatus() {
    const result = await refetch({ cancelRefetch: false });
    if (result.isSuccess) {
      setNeedsStatus(false);
      if (result.data.data.status !== 'pending') onResolved?.(result.data.data);
      if (result.data.data.status === 'approved') {
        await Promise.all([keys.candidates, keys.audit, keys.dashboard].map((key) => cache.invalidateQueries({ queryKey: [key] })));
      }
    }
  }
  const decision = useSave(async (approve) => {
    const result = await (approve ? services.approveAction(action.id) : services.rejectAction(action.id));
    cache.setQueryData([keys.actions, 'detail', action.id], { success: true, data: result.data.action });
    onResolved?.(result.data.action);
    if (result.data.candidate) {
      await Promise.all([keys.candidates, keys.audit, keys.dashboard].map((key) => cache.invalidateQueries({ queryKey: [key] })));
    }
    return result;
  }, {
    invalidate: [keys.actions],
    async onError() {
      setNeedsStatus(true);
      await refreshStatus();
    },
  });
  const isPending = status === 'pending';
  const blocked = decision.isPending || actionQuery.isFetching || actionQuery.isError || needsStatus;
  return <section aria-label="Proposed stage change" className="mt-4 overflow-hidden rounded-[10px] border border-primary-200 bg-white">
    <div className="flex items-start gap-3 border-b border-primary-100 bg-primary-50/80 p-4">
      <span className="grid size-8 shrink-0 place-items-center rounded-md bg-primary-100 text-primary-800">
        {status === 'approved' ? <Check size={18} aria-hidden /> : <ShieldCheck size={18} aria-hidden />}
      </span>
      <div><h3 className="text-sm">{isPending ? 'Review proposed change' : statusText[status] ?? label(status)}</h3>
        <p className="mt-1 text-xs text-muted">{action.candidateName}{action.jobTitle ? ' · ' + action.jobTitle : ''}</p></div>
    </div>
    <div className="p-4">
      <div className="flex flex-wrap items-center gap-3">
        <div><p className="mb-1 text-xs text-muted">Current at proposal</p><Badge value={action.currentStage} /></div>
        <ArrowRight size={16} className="mt-4 text-muted" aria-hidden />
        <div><p className="mb-1 text-xs text-muted">{status === 'approved' ? 'Resulting stage' : 'Proposed stage'}</p><Badge value={action.proposedStage} /></div>
      </div>
      {isPending && <p className="mt-3 text-xs text-muted">No recruitment records will change until you approve this action.</p>}
      {isPending && <p className="mt-2 flex items-center gap-1.5 text-xs text-muted"><Clock3 size={14} aria-hidden />Expires {date(action.expiresAt, true)}</p>}
      <p className="mt-2 break-all text-xs text-muted">Action ID {action.id}</p>
      {status === 'approved' && <p className="mt-3 text-xs text-success">The candidate stage was updated.</p>}
      {status === 'rejected' && <p className="mt-3 text-xs text-muted">The candidate’s stage was not changed.</p>}
      {(status === 'expired' || status === 'failed') && <p className="mt-3 text-xs text-warning">Ask the assistant to create a new proposal.</p>}
      {decision.error && <p role="alert" className="mt-3 rounded-lg bg-danger-bg p-2 text-xs text-danger">{errorText(decision.error)}</p>}
      {(actionQuery.isError || needsStatus) && <div className="mt-3 flex flex-wrap items-center gap-2">
        <p role="alert" className="text-xs text-danger">{actionQuery.error ? errorText(actionQuery.error) : 'Checking the recorded action status.'}</p>
        <Button busy={actionQuery.isFetching} onClick={refreshStatus}>Refresh status</Button></div>}
      {isPending && recruiter && <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="primary" busy={decision.isPending && decision.variables} disabled={blocked}
          onClick={() => decision.mutate(true)}>Approve change</Button>
        <Button busy={decision.isPending && !decision.variables} disabled={blocked}
          onClick={() => decision.mutate(false)}>Reject</Button>
      </div>}
    </div>
  </section>;
}

export function ChatMessage({ message, onOpen }) {
  if (message.role === 'user') return <div className="flex justify-end">
    <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-xl rounded-tr-sm bg-primary-50 px-4 py-3 leading-6 text-primary-900">{message.content}</p>
  </div>;
  const { answer, sources = [], pendingAction } = message;
  return <article aria-label="Assistant response" className="flex items-start gap-2.5 sm:gap-3">
    <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-primary-50 text-primary-700"><Bot size={18} aria-hidden /></span>
    <div className="min-w-0 flex-1">
      <p className="mb-1 text-xs font-semibold text-muted">HireFlow assistant</p>
      <AnswerMarkdown answer={answer} sources={sources} onOpen={onOpen} />
      {!!sources.length && <section aria-label="Sources" className="mt-4">
        <h3 className="mb-2 text-xs font-semibold text-muted">Sources</h3>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{sources.map((source, index) =>
          <SourceCard source={source} index={index} key={source.id} onOpen={onOpen} />)}</div>
      </section>}
      {pendingAction && <ActionApprovalCard initial={pendingAction} />}
    </div>
  </article>;
}
