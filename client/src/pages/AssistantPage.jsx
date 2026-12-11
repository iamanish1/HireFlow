import { ArrowRight, ArrowUp, Bot, Clock3, FileText, Kanban, Plus, ShieldCheck, Users } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ActionApprovalCard, ChatMessage, SourcePreview } from '../components/assistant.jsx';
import { Badge, Button, PageHeader } from '../components/ui.jsx';
import { useAuth, useRecruiter } from '../context/AuthContext.jsx';
import { keys, usePendingActions } from '../hooks/data.js';
import { services } from '../services/index.js';
import { isMock } from '../services/session.js';
import { errorText } from '../utils/recruitment.js';

const suggestions = [
  [Clock3, 'Which candidates can join within 30 days?'],
  [Users, 'Show candidates currently in the interview stage.'],
  [Kanban, 'Summarize our recruitment pipeline.'],
  [FileText, 'What does our recruitment policy say about notice periods?'],
  [ShieldCheck, 'Find candidates who meet our joining requirements.'],
  [ArrowRight, 'Move a candidate to the interview stage.', true],
];
function savedConversation(key) {
  if (!isMock) return [];
  try { return JSON.parse(sessionStorage.getItem(key)) ?? []; }
  catch { return []; }
}
function ChatEmptyState({ recruiter, onSend }) {
  return <div className="mx-auto max-w-2xl px-4 py-8 sm:py-12">
    <span className="mb-4 grid size-11 place-items-center rounded-lg bg-primary-50 text-primary-700"><Bot size={23} aria-hidden /></span>
    <h2 className="text-2xl">How can I help with your hiring workflow?</h2>
    <p className="mb-6 mt-2 leading-6 text-muted">Ask about applications, hiring progress, or recruitment policies.</p>
    <div className="grid gap-2 sm:grid-cols-2">{suggestions.filter(([, , write]) => !write || recruiter).map(([Icon, text]) =>
      <button type="button" key={text} onClick={() => onSend(text)}
        className="surface flex min-h-16 items-center gap-2.5 p-3 text-left text-[13px] font-medium hover:border-primary-300 hover:bg-primary-50">
        <Icon size={17} className="shrink-0 text-primary-700" aria-hidden />{text}<ArrowRight size={14} className="ml-auto shrink-0 text-muted" aria-hidden />
      </button>)}</div>
  </div>;
}
export default function AssistantPage() {
  const { user } = useAuth();
  const recruiter = useRecruiter();
  const cache = useQueryClient();
  const storageKey = 'hireflow.demo.conversation.v1.' + user.id;
  const [messages, setMessages] = useState(() => savedConversation(storageKey));
  const [draft, setDraft] = useState('');
  const [source, setSource] = useState(null);
  const [resolved, setResolved] = useState([]);
  const pending = usePendingActions(recruiter);
  const area = useRef(null);
  const pendingCall = useRef(false);
  const request = useMutation({
    mutationFn: (payload) => services.sendMessage(payload),
    onSuccess({ data }) {
      setMessages((current) => [...current, { key: crypto.randomUUID(), role: 'assistant', ...data }]);
      if (data.pendingAction) cache.invalidateQueries({ queryKey: [keys.actions] });
    },
    onSettled() { pendingCall.current = false; },
  });
  const visibleIds = new Set(messages.map(({ pendingAction }) => pendingAction?.id).filter(Boolean));
  const recovered = [...new Map([...(pending.data ?? []), ...resolved].map((action) => [action.id, action])).values()]
    .filter(({ id }) => !visibleIds.has(id));

  useEffect(() => {
    if (isMock) {
      try { sessionStorage.setItem(storageKey, JSON.stringify(messages.slice(-60))); }
      catch { /* Conversation remains available in memory. */ }
    }
    if (area.current) area.current.scrollTop = area.current.scrollHeight;
  }, [messages, request.isPending, storageKey]);

  function send(text) {
    const message = text.trim();
    if (!message || message.length > 2000 || pendingCall.current) return;
    pendingCall.current = true;
    const history = messages.filter(({ role }) => role === 'user').slice(-6).map(({ content }) => content.slice(0, 1200));
    setMessages((current) => [...current, { key: crypto.randomUUID(), role: 'user', content: message }]);
    setDraft('');
    request.mutate({ message, history });
  }
  return <>
    <PageHeader title="AI assistant" description="Ask about recruitment records and policy documents."
      actions={<>{isMock && <Badge>Demo mode</Badge>}
        <Button icon={Plus} disabled={!messages.length || request.isPending} onClick={() => {
          setMessages([]); setDraft(''); setResolved([]); request.reset();
        }}>New conversation</Button></>} />
    <div className="surface flex h-[calc(100dvh-218px)] min-h-[390px] flex-col sm:h-[calc(100dvh-184px)]">
      <div ref={area} className="flex-1 overflow-y-auto" role="log" aria-label="Assistant conversation">
        {recruiter && (recovered.length > 0 || pending.isError) && <section aria-label="Outstanding proposals" className="mx-auto max-w-[920px] px-4 pt-4 sm:px-6">
          <h2 className="text-sm">Outstanding proposals</h2>
          {pending.isError && <div className="mt-2 flex flex-wrap items-center gap-2">
            <p role="alert" className="text-xs text-danger">{errorText(pending.error)}</p><Button onClick={() => pending.refetch()}>Retry</Button>
          </div>}
          {recovered.map((action) => <ActionApprovalCard key={action.id} initial={action} onResolved={(result) => {
            setResolved((current) => [...current.filter(({ id }) => id !== result.id), result]);
          }} />)}
        </section>}
        {!messages.length ? <ChatEmptyState recruiter={recruiter} onSend={send} /> :
          <div className="mx-auto grid max-w-[920px] gap-6 p-4 sm:p-6">
            {messages.map((message) => <ChatMessage message={message} key={message.key} onOpen={setSource} />)}
            {request.isPending && <p role="status" className="flex items-center gap-2 text-sm text-muted"><Bot size={18} aria-hidden />Processing request…</p>}
            {request.error && <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger/20 bg-danger-bg p-3 text-danger">
              <p role="alert">{errorText(request.error)}</p>
              <Button onClick={() => { pendingCall.current = true; request.mutate(request.variables); }}>Retry</Button>
            </div>}
          </div>}
      </div>
      <div className="sticky bottom-0 shrink-0 border-t border-line bg-white px-3 py-3 sm:px-6">
        <form className="mx-auto flex max-w-[920px] items-end gap-2" onSubmit={(event) => { event.preventDefault(); send(draft); }}>
          <label htmlFor="chat-message" className="sr-only">Ask the assistant</label>
          <textarea id="chat-message" rows={2} maxLength={2000} className="control min-h-14 resize-none" placeholder="Ask about candidates, jobs, or policies…"
            value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); send(draft); }
            }} />
          <Button variant="primary" icon={ArrowUp} type="submit" disabled={!draft.trim()} busy={request.isPending}
            className="mb-px" aria-label="Send message"><span className="hidden sm:inline">Send</span></Button>
        </form>
        {draft.length >= 1800 && <p className="mx-auto mt-1 max-w-[920px] text-right text-xs tabular-nums text-muted">{draft.length} / 2,000</p>}
      </div>
    </div>
    {source && <SourcePreview source={source} onClose={() => setSource(null)} />}
  </>;
}
