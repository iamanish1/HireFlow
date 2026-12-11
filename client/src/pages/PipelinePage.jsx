import { DndContext, DragOverlay, PointerSensor, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core';
import { ArrowLeftRight, ExternalLink, GripVertical } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { StageDialog, useStageMove } from '../components/RecruitmentForms.jsx';
import { Avatar, Badge, ErrorState, Menu, MenuItem, PageHeader, SearchInput, Select, Skeleton } from '../components/ui.jsx';
import { useRecruiter } from '../context/AuthContext.jsx';
import { jobOptions, useAllCandidates, useDebounce, useJobOptions } from '../hooks/data.js';
import { experience, label, notice, stages } from '../utils/recruitment.js';

function CandidateCard({ candidate, recruiter, onStage }) {
  const { setNodeRef, attributes, listeners, isDragging } = useDraggable({ id: candidate._id, disabled: !recruiter });
  return <article ref={setNodeRef} className={'surface p-3 ' + (isDragging ? 'opacity-55 ring-1 ring-primary-400' : '')}>
    <div className="flex items-start gap-2">
      <Avatar name={candidate.name} className="size-7" />
      <div className="min-w-0 flex-1">
        <Link to={'/candidates/' + candidate._id} className="block break-words text-[13px] font-semibold hover:text-primary-700 hover:underline">{candidate.name}</Link>
        <p className="mt-0.5 break-words text-xs text-muted">{candidate.jobTitle}</p>
      </div>
      <Menu label={'Actions for ' + candidate.name}><MenuItem icon={ExternalLink} to={'/candidates/' + candidate._id}>View profile</MenuItem>
        {recruiter && <MenuItem icon={ArrowLeftRight} onClick={() => onStage(candidate)}>Change stage</MenuItem>}</Menu>
    </div>
    <div className="mt-3 flex flex-wrap gap-x-2 gap-y-1 text-xs text-muted">
      <span>{experience(candidate.experienceYears)}</span><span aria-hidden>·</span><span>{notice(candidate.noticePeriodDays)}</span>
    </div>
    <div className="mt-2 flex items-center justify-between gap-2">
      <div className="flex min-w-0 flex-wrap gap-1">{candidate.skills?.slice(0, 2).map((skill) =>
        <span key={skill} className="rounded bg-subtle px-1.5 py-0.5 text-[11px] text-slate-700">{skill}</span>)}</div>
      {recruiter && <button type="button" {...attributes} {...listeners} aria-label={'Drag ' + candidate.name + ' to another stage'}
        className="grid size-8 shrink-0 touch-none cursor-grab place-items-center rounded text-muted hover:bg-subtle"><GripVertical size={16} aria-hidden /></button>}
    </div>
  </article>;
}

function PipelineColumn({ stage, candidates, recruiter, onStage }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage, disabled: !recruiter });
  return <section ref={setNodeRef} aria-label={label(stage) + ' stage'}
    className={'min-h-64 w-[225px] shrink-0 rounded-lg border p-2.5 ' + (isOver ? 'border-primary-500 bg-primary-50' : 'border-line bg-subtle/75')}>
    <div className="mb-3 flex items-center justify-between gap-2"><Badge value={stage} /><span className="text-xs tabular-nums text-muted">{candidates.length}</span></div>
    <div className="grid gap-2.5">{candidates.map((candidate) =>
      <CandidateCard key={candidate._id} candidate={candidate} recruiter={recruiter} onStage={onStage} />)}
      {!candidates.length && <p className="rounded-lg border border-dashed border-slate-300 px-2 py-5 text-center text-xs text-muted">No candidates in {label(stage).toLowerCase()}</p>}
    </div>
  </section>;
}
export default function PipelinePage() {
  const recruiter = useRecruiter();
  const [params, setParams] = useSearchParams();
  const jobId = /^[a-f0-9]{24}$/i.test(params.get('jobId') ?? '') ? params.get('jobId') : '';
  const [search, setSearch] = useState('');
  const [stageCandidate, setStageCandidate] = useState(null);
  const [dragged, setDragged] = useState(null);
  const jobs = useJobOptions();
  const query = useAllCandidates({ jobId, search: useDebounce(search) });
  const mutation = useStageMove();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 7 } }));

  function dropped({ active, over }) {
    setDragged(null);
    if (!recruiter || !over || mutation.isPending) return;
    const candidate = query.data?.find(({ _id }) => _id === active.id);
    if (candidate && candidate.stage !== over.id) mutation.mutate({ id: candidate._id, stage: over.id });
  }
  return <>
    <PageHeader title="Hiring pipeline" description="Track candidate progress across recruitment stages." />
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <div className="min-w-48 flex-1 sm:max-w-xs"><SearchInput value={search} onChange={setSearch} placeholder="Search candidates" /></div>
      <Select aria-label="Filter pipeline by job" placeholder="All jobs" options={jobOptions(jobs.data)} value={jobId}
        onChange={(event) => setParams(event.target.value ? { jobId: event.target.value } : {}, { replace: true })} />
      <span aria-live="polite" className="ml-auto text-xs text-muted">{query.data?.length ?? '—'} candidates</span>
    </div>
    {jobs.isError && <div className="mb-4"><ErrorState error={jobs.error} retry={jobs.refetch} title="Job filters are unavailable" /></div>}
    {query.isPending ? <Skeleton /> : query.isError ? <ErrorState error={query.error} retry={query.refetch} /> :
      <DndContext sensors={sensors} onDragEnd={dropped} onDragCancel={() => setDragged(null)}
        onDragStart={({ active }) => setDragged(query.data.find(({ _id }) => _id === active.id))}>
        <div role="region" aria-label="Hiring stages board" tabIndex={0} className="flex min-w-0 gap-3 overflow-x-auto pb-4">
          {stages.map((stage) => <PipelineColumn key={stage} stage={stage} candidates={query.data.filter((item) => item.stage === stage)}
            recruiter={recruiter && !mutation.isPending} onStage={setStageCandidate} />)}
        </div>
        <DragOverlay dropAnimation={null}>{dragged && <div className="surface flex items-center gap-2 border-primary-300 p-3 shadow-lg">
          <Avatar name={dragged.name} className="size-7" /><div>
            <p className="font-semibold">{dragged.name}</p><p className="text-xs text-muted">{dragged.jobTitle}</p>
          </div>
        </div>}</DragOverlay>
      </DndContext>}
    {stageCandidate && <StageDialog candidate={stageCandidate} onClose={() => setStageCandidate(null)} />}
  </>;
}
