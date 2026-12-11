import { Plus, X } from 'lucide-react';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, ErrorState, Field, IconButton, Overlay, Select } from './ui.jsx';
import { jobOptions, keys, useJobOptions, useSave } from '../hooks/data.js';
import { services } from '../services/index.js';
import { candidateDefaults, candidateSchema, formDefaults, jobDefaults, jobSchema } from '../utils/forms.js';
import { employmentTypes, errorText, jobStatuses, stages } from '../utils/recruitment.js';

function SkillsInput({ value = [], onChange, ...props }) {
  const [draft, setDraft] = useState('');
  const append = () => {
    const entries = draft.split(/[,;]+/).map((entry) => entry.trim().toLowerCase()).filter(Boolean);
    if (entries.length) onChange([...new Set([...value, ...entries])].slice(0, 30));
    setDraft('');
  };
  return <div className="grid gap-2">
    <div className="flex gap-2">
      <input {...props} className="control" value={draft} maxLength={60} placeholder="Type a skill and press Enter"
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ',') { event.preventDefault(); append(); } }} />
      <IconButton icon={Plus} label="Add skill" onClick={append} disabled={!draft.trim()} />
    </div>
    {value.length > 0 && <div className="flex flex-wrap gap-2">{value.map((skill) =>
      <span key={skill} className="inline-flex items-center gap-1 rounded-md bg-primary-50 pl-2 text-xs font-medium text-primary-800">
        {skill}<IconButton icon={X} label={'Remove ' + skill} className="size-6 text-primary-800" onClick={() => onChange(value.filter((item) => item !== skill))} />
      </span>)}</div>}
  </div>;
}

function Fields({ form, specs }) {
  const { register, control, formState: { errors } } = form;
  return <div className="grid gap-4 sm:grid-cols-2">
    {specs.map(({ name, title, hint, required, full, options, placeholder, type = 'text', step, disabled }) =>
      <div key={name} className={full ? 'sm:col-span-2' : undefined}>
        <Field label={title} required={required} hint={hint} error={errors[name]?.message}>{(aria) =>
          type === 'skills' ? <Controller name={name} control={control} render={({ field }) => <SkillsInput {...aria} {...field} />} /> :
            options ? <Controller name={name} control={control} render={({ field }) =>
              <Select {...aria} {...field} options={options} placeholder={placeholder} disabled={disabled} />} /> :
              type === 'textarea' ? <textarea {...aria} {...register(name)} className="control min-h-28 resize-y" rows={4} placeholder={placeholder} /> :
                <input {...aria} {...register(name)} className="control" type={type} min={type === 'number' ? 0 : undefined}
                  step={step} placeholder={placeholder} />
        }</Field>
      </div>)}
  </div>;
}

const jobFields = [
  { name: 'title', title: 'Job title', required: true, full: true, placeholder: 'e.g. Full Stack Developer' },
  { name: 'department', title: 'Department', placeholder: 'e.g. Engineering' },
  { name: 'location', title: 'Location', placeholder: 'e.g. Remote' },
  { name: 'employmentType', title: 'Employment type', options: employmentTypes },
  { name: 'status', title: 'Status', options: jobStatuses },
  { name: 'description', title: 'Description', type: 'textarea', full: true },
  { name: 'skills', title: 'Required skills', type: 'skills', full: true },
];

function FormDrawer({ form, title, description, specs, mutation, onClose, children, submitText, editing }) {
  const { isDirty, dirtyFields } = form.formState;
  return <Overlay title={title} description={description} drawer busy={mutation.isPending} onClose={onClose}
    footer={<><Button onClick={onClose} disabled={mutation.isPending}>Cancel</Button>
      <Button variant="primary" type="submit" form="record-form" disabled={editing && !isDirty} busy={mutation.isPending}>{submitText}</Button></>}>
    <form id="record-form" noValidate onSubmit={form.handleSubmit((fields) => {
      if (mutation.isPending || (editing && !isDirty)) return;
      mutation.mutate(editing ? Object.fromEntries(Object.entries(fields).filter(([key]) => dirtyFields[key])) : fields);
    })}>
      {children}
      <Fields form={form} specs={specs} />
      {mutation.error && <p role="alert" className="mt-4 rounded-lg bg-danger-bg p-3 text-danger">{errorText(mutation.error)}</p>}
    </form>
  </Overlay>;
}

export function JobForm({ job, onClose }) {
  const form = useForm({ resolver: zodResolver(jobSchema), defaultValues: formDefaults(jobDefaults, job) });
  const mutation = useSave((data) => job ? services.updateJob(job._id, data) : services.createJob(data), {
    invalidate: [keys.jobs, keys.dashboard, keys.candidates], success: job ? 'Job updated' : 'Job created', onSuccess: onClose,
  });
  return <FormDrawer form={form} title={job ? 'Edit job' : 'Create job'} description="Set the role details, requirements, and hiring status."
    specs={jobFields} mutation={mutation} onClose={onClose} editing={!!job} submitText={job ? 'Save changes' : 'Create job'} />;
}
export function CandidateForm({ candidate, jobId, onClose }) {
  const jobs = useJobOptions();
  const form = useForm({ resolver: zodResolver(candidateSchema), defaultValues: formDefaults(
    { ...candidateDefaults, jobId: jobId ?? '' }, candidate,
  ) });
  const mutation = useSave((data) => candidate ? services.updateCandidate(candidate._id, data) : services.createCandidate(data), {
    invalidate: [keys.candidates, keys.dashboard, keys.audit, keys.actions], success: candidate ? 'Candidate updated' : 'Candidate added', onSuccess: onClose,
  });
  const specs = [
    { name: 'name', title: 'Full name', required: true, full: true },
    { name: 'email', title: 'Email', required: true, type: 'email' },
    { name: 'phone', title: 'Phone', type: 'tel' },
    { name: 'jobId', title: 'Associated job', required: true, options: jobOptions(jobs.data), placeholder: jobs.isPending ? 'Loading jobs…' : 'Select a job', disabled: jobs.isPending },
    { name: 'stage', title: 'Hiring stage', options: stages },
    { name: 'currentCompany', title: 'Current company' }, { name: 'location', title: 'Location' },
    { name: 'experienceYears', title: 'Experience in years', type: 'number', step: 'any', placeholder: 'Not specified' },
    { name: 'noticePeriodDays', title: 'Notice period in days', type: 'number', placeholder: 'Unknown', hint: 'Enter 0 for immediate availability.' },
    { name: 'skills', title: 'Skills', type: 'skills', full: true },
    { name: 'notes', title: 'Recruiter notes', type: 'textarea', full: true },
  ];
  return <FormDrawer form={form} title={candidate ? 'Edit candidate' : 'Add candidate'} description="Add application details and track where the candidate is in the pipeline."
    specs={specs} mutation={mutation} onClose={onClose} editing={!!candidate} submitText={candidate ? 'Save changes' : 'Add candidate'}>
    {jobs.isError && <div className="mb-4"><ErrorState error={jobs.error} retry={jobs.refetch} /></div>}
    {jobs.isSuccess && !jobs.data.length && <p className="mb-4 text-warning">Create a job before adding a candidate.</p>}
  </FormDrawer>;
}

export function StageDialog({ candidate, onClose }) {
  const [stage, setStage] = useState(candidate.stage);
  const mutation = useStageMove(onClose);
  return <Overlay title="Change hiring stage" description={candidate.name} onClose={onClose} busy={mutation.isPending}
    footer={<><Button disabled={mutation.isPending} onClick={onClose}>Cancel</Button>
      <Button variant="primary" busy={mutation.isPending} disabled={stage === candidate.stage}
        onClick={() => mutation.mutate({ id: candidate._id, stage })}>Update stage</Button></>}>
    <Field label="Hiring stage">{(props) => <Select {...props} options={stages} value={stage} onChange={(event) => setStage(event.target.value)} />}</Field>
    {mutation.error && <p className="mt-3 text-danger" role="alert">{errorText(mutation.error)}</p>}
  </Overlay>;
}

export function useStageMove(onSuccess) {
  return useSave(({ id, stage }) => services.updateCandidateStage(id, stage), {
    invalidate: [keys.candidates, keys.dashboard, keys.audit, keys.actions], success: 'Stage updated', onSuccess,
  });
}
