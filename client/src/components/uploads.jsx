import { ArrowLeft, ArrowRight, Download, FileText, FileUp, UploadCloud, X } from 'lucide-react';
import { useId, useState } from 'react';
import { Button, ErrorState, Field, IconButton, Overlay, Select, buttonClass } from './ui.jsx';
import { jobOptions, keys, useJobOptions, useSave } from '../hooks/data.js';
import { services } from '../services/index.js';
import { isMock } from '../services/session.js';
import { errorText, fileSize } from '../utils/recruitment.js';
import csvSample from '../../../sample-data/messy-candidates.csv?url';

export function FileUpload({ file, onChange, accept, hint, disabled, error }) {
  const id = useId();
  const [hover, setHover] = useState(false);
  if (file) return <div className="flex items-center gap-3 rounded-lg border border-line p-3">
    <FileText size={20} className="shrink-0 text-primary-700" aria-hidden />
    <div className="min-w-0 flex-1"><p className="break-words font-medium">{file.name}</p><p className="text-xs text-muted">{fileSize(file.size)}</p></div>
    <IconButton icon={X} label="Remove selected file" onClick={() => onChange(null)} disabled={disabled} />
  </div>;
  return <div className="grid gap-2">
    <div className={'rounded-lg border border-dashed p-6 text-center ' + (hover ? 'border-primary-600 bg-primary-50' : 'border-slate-300 bg-canvas')}
      onDragOver={(event) => { event.preventDefault(); if (!disabled) setHover(true); }}
      onDragLeave={() => setHover(false)}
      onDrop={(event) => { event.preventDefault(); setHover(false); if (!disabled) onChange(event.dataTransfer.files[0] ?? null); }}>
      <UploadCloud size={24} className="mx-auto mb-3 text-primary-700" aria-hidden />
      <p className="font-medium">Drag and drop a file</p>
      <p className="mb-3 mt-1 text-xs text-muted">{hint}</p>
      <input id={id} type="file" accept={accept} disabled={disabled} className="sr-only peer"
        onChange={(event) => onChange(event.target.files[0] ?? null)} />
      <label htmlFor={id} className={buttonClass('secondary', 'cursor-pointer peer-focus-visible:outline-2 peer-focus-visible:outline-primary-500')}>Browse files</label>
    </div>
    {error && <p className="text-danger" role="alert">{error}</p>}
  </div>;
}

export function validateFile(file, kind) {
  if (!file?.size) return 'Choose a non-empty file.';
  const csv = kind === 'csv';
  if (!(csv ? /\.csv$/i : /\.(pdf|txt)$/i).test(file.name)) return csv ? 'Select a CSV file.' : 'Select a PDF or TXT file.';
  if (file.size > (csv ? 2097152 : 5242880)) return csv ? 'CSV files must be 2 MB or smaller.' : 'Documents must be 5 MB or smaller.';
  return null;
}

export function ImportReport({ report }) {
  const stats = [['Total rows', report.totalRows], ['Imported', report.imported], ['Duplicates', report.duplicates],
    ['Invalid', report.invalid], ['Normalized', report.normalizedRows]];
  return <div className="grid gap-4">
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-5">{stats.map(([name, value]) =>
      <div key={name} className="rounded-lg border border-line bg-canvas p-3">
        <dt className="text-xs font-medium text-muted">{name}</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{value}</dd>
      </div>)}</dl>
    <p className="text-muted">Normalized rows count imported applications whose source values were cleaned.</p>
    {report.errors.length > 0 && <div className="max-h-72 overflow-auto rounded-lg border border-line">
      <table className="w-full text-left text-sm"><thead className="sticky top-0 bg-subtle"><tr><th className="p-3">CSV row</th><th className="p-3">Reason</th></tr></thead>
        <tbody className="divide-y divide-line">{report.errors.map(({ row, reason }) =>
          <tr key={row}><td className="p-3 tabular-nums">{row}</td><td className="p-3">{reason}</td></tr>)}</tbody></table>
    </div>}
  </div>;
}

export function CSVImportDialog({ onClose, initialJobId = '' }) {
  const jobs = useJobOptions();
  const [jobId, setJob] = useState(initialJobId);
  const [file, setFile] = useState(null);
  const [error, setError] = useState(null);
  const [step, setStep] = useState(1);
  const mutation = useSave(() => services.importCandidates(file, jobId), {
    invalidate: [keys.candidates, keys.dashboard], onSuccess: () => setStep(3),
  });
  const options = jobOptions(jobs.data);
  const details = ['Select a job and the CSV file you want to import.', 'Verify the target job and file before importing.', 'Review the rows processed by this import.'];
  return <Overlay title={['Import candidates', 'Review import', 'Import results'][step - 1]} description={details[step - 1]}
    wide onClose={onClose} busy={mutation.isPending}
    footer={step === 3 ? <Button variant="primary" onClick={onClose}>Done</Button> : <>
      <Button icon={step === 2 ? ArrowLeft : undefined} onClick={step === 2 ? () => setStep(1) : onClose}
        disabled={mutation.isPending}>{step === 2 ? 'Back' : 'Cancel'}</Button>
      <Button variant="primary" icon={step === 1 ? ArrowRight : FileUp}
        disabled={step === 1 && (!file || !jobId || !!error)} busy={mutation.isPending}
        onClick={() => step === 1 ? setStep(2) : mutation.mutate()}>{step === 1 ? 'Review' : 'Import CSV'}</Button>
    </>}>
    {step === 1 && <div className="grid gap-4">
      {jobs.isError && <ErrorState error={jobs.error} retry={jobs.refetch} />}
      <Field label="Associated job" required>{(props) => <Select {...props} options={options} value={jobId}
        placeholder={jobs.isPending ? 'Loading jobs…' : 'Select a job'} onChange={(event) => setJob(event.target.value)} />}</Field>
      <FileUpload file={file} accept=".csv,text/csv" hint="UTF-8 CSV · up to 2 MB and 1,000 rows" error={error}
        onChange={(value) => { const invalid = value ? validateFile(value, 'csv') : null; setError(invalid); setFile(invalid ? null : value); }} />
      <a download="messy-candidates.csv" href={csvSample} className="inline-flex w-fit items-center gap-2 text-sm font-medium text-primary-700 hover:underline"><Download size={15} />Download sample CSV</a>
    </div>}
    {step === 2 && <div className="grid gap-3">
      <dl className="grid gap-3 rounded-lg border border-line bg-canvas p-4 sm:grid-cols-2">
        <div><dt className="text-xs text-muted">Job</dt><dd className="mt-1 font-medium">{options.find(({ value }) => value === jobId)?.text}</dd></div>
        <div><dt className="text-xs text-muted">File</dt><dd className="mt-1 break-words font-medium">{file.name} · {fileSize(file.size)}</dd></div>
      </dl>
      <p className="text-muted">Rows are validated during import. Invalid rows and duplicate applications are skipped and listed in the report.</p>
      {mutation.error && <p role="alert" className="rounded-lg bg-danger-bg p-3 text-danger">{errorText(mutation.error)}</p>}
    </div>}
    {step === 3 && <ImportReport report={mutation.data.data} />}
  </Overlay>;
}

export function DocumentUploadDialog({ onClose }) {
  const [file, setFile] = useState(null);
  const [error, setError] = useState(null);
  const mutation = useSave(() => services.uploadDocument(file), {
    invalidate: [keys.documents], success: 'Document uploaded', onSuccess: onClose,
  });
  return <Overlay title="Upload document" description="Add a policy or guideline to the knowledge base." busy={mutation.isPending} onClose={onClose}
    footer={<><Button disabled={mutation.isPending} onClick={onClose}>Cancel</Button>
      <Button variant="primary" icon={FileUp} disabled={!file} busy={mutation.isPending} onClick={() => mutation.mutate()}>{mutation.isPending ? 'Processing file' : 'Upload document'}</Button></>}>
    <FileUpload file={file} accept=".pdf,.txt,application/pdf,text/plain" hint="PDF or UTF-8 TXT · up to 5 MB"
      disabled={mutation.isPending} error={error} onChange={(value) => {
        const invalid = value ? validateFile(value, 'document') : null;
        setError(invalid); setFile(invalid ? null : value);
      }} />
    {isMock && <p className="mt-3 text-xs text-muted">Demo mode extracts TXT files. PDF uploads record file details and leave text extraction for the API.</p>}
    {mutation.error && <p role="alert" className="mt-3 text-danger">{errorText(mutation.error)}</p>}
  </Overlay>;
}
