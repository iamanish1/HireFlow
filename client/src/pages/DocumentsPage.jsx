import { Eye, FileText, FileUp, Files, Trash2 } from 'lucide-react';
import { useState } from 'react';
import DocumentPreview from '../components/DocumentPreview.jsx';
import { DocumentUploadDialog } from '../components/uploads.jsx';
import { Button, ConfirmDialog, DataTable, EmptyState, ErrorState, Menu, MenuItem, PageHeader, Skeleton } from '../components/ui.jsx';
import { useRecruiter } from '../context/AuthContext.jsx';
import { keys, useDocuments, useSave } from '../hooks/data.js';
import { services } from '../services/index.js';
import { date, fileSize } from '../utils/recruitment.js';

export default function DocumentsPage() {
  const recruiter = useRecruiter();
  const [page, setPage] = useState(1);
  const [overlay, setOverlay] = useState(null);
  const query = useDocuments({ page, limit: 10 });
  const close = () => setOverlay(null);
  const deletion = useSave((id) => services.deleteDocument(id), {
    invalidate: [keys.documents], success: 'Document deleted', onSuccess: () => { close(); setPage(1); },
  });
  const columns = [
    { key: 'filename', title: 'Document', render: (document) => <button type="button" className="inline-flex min-w-44 items-center gap-2.5 text-left font-medium hover:text-primary-700"
      onClick={() => setOverlay({ type: 'view', document })}>
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary-50 text-primary-700"><FileText size={16} aria-hidden /></span>
      <span className="max-w-64 [overflow-wrap:anywhere]">{document.filename}</span>
    </button> },
    { key: 'mimeType', title: 'Type', render: ({ mimeType }) => mimeType === 'application/pdf' ? 'PDF' : 'TXT' },
    { key: 'size', title: 'Size', render: ({ size }) => <span className="whitespace-nowrap">{fileSize(size)}</span> },
    { key: 'chunkCount', title: 'Chunks', render: ({ chunkCount }) => chunkCount ?? '—' },
    { key: 'createdAt', title: 'Uploaded', render: ({ createdAt }) => <span className="whitespace-nowrap">{date(createdAt)}</span> },
    { key: 'uploadedByName', title: 'Uploaded by' },
    { key: 'actions', title: 'Actions', render: (document) => <Menu label={'Actions for ' + document.filename}>
      <MenuItem icon={Eye} onClick={() => setOverlay({ type: 'view', document })}>View document</MenuItem>
      {recruiter && <MenuItem icon={Trash2} danger onClick={() => { deletion.reset(); setOverlay({ type: 'delete', document }); }}>Delete document</MenuItem>}
    </Menu> },
  ];
  return <>
    <PageHeader title="Knowledge base" description="Manage recruitment policies and documents used by the AI assistant."
      actions={recruiter && <Button variant="primary" icon={FileUp} onClick={() => setOverlay({ type: 'upload' })}>Upload document</Button>} />
    {query.isPending ? <Skeleton /> : query.isError ? <ErrorState error={query.error} retry={query.refetch} /> : <>
      <p className="mb-3 text-xs text-muted">{query.data.pagination.total} documents</p>
      <DataTable name="Knowledge base documents" columns={columns} rows={query.data.data} pagination={query.data.pagination} setPage={setPage}
        empty={<EmptyState icon={Files} title="No documents yet" description="Add recruitment policies to give the assistant context."
          action={recruiter && <Button icon={FileUp} onClick={() => setOverlay({ type: 'upload' })}>Upload document</Button>} />} />
    </>}
    {overlay?.type === 'view' && <DocumentPreview id={overlay.document._id} onClose={close} />}
    {overlay?.type === 'upload' && <DocumentUploadDialog onClose={close} />}
    {overlay?.type === 'delete' && <ConfirmDialog title={'Delete ' + overlay.document.filename + '?'}
      description="This removes the document from the knowledge base and from future assistant searches."
      confirmText="Delete document" onConfirm={() => deletion.mutate(overlay.document._id)} onClose={close}
      busy={deletion.isPending} error={deletion.error} />}
  </>;
}
