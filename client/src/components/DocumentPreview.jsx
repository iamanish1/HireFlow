import { FileText } from 'lucide-react';
import { useDocument } from '../hooks/data.js';
import { date, fileSize } from '../utils/recruitment.js';
import { Details } from './recordDetails.jsx';
import { EmptyState, ErrorState, Overlay, Skeleton } from './ui.jsx';

export default function DocumentPreview({ id, source, onClose }) {
  const query = useDocument(id);
  const document = query.data?.data;
  const chunks = document?.chunks?.length ? document.chunks : source ? [{
    chunkId: source.chunkId, pageNumber: source.pageNumber, text: source.excerpt,
  }] : [];
  return <Overlay title={document?.filename ?? source?.label ?? 'Document preview'} description="Document details and available extracted text."
    drawer onClose={onClose}>
    {query.isPending && <Skeleton rows={3} />}
    {query.isError && <ErrorState error={query.error} retry={query.refetch} />}
    {document && <Details entries={[
      ['Type', document.mimeType === 'application/pdf' ? 'PDF' : 'TXT'], ['File size', fileSize(document.size)],
      ['Chunks', String(document.chunkCount ?? 0)], ['Uploaded', date(document.createdAt)],
      ['Uploaded by', document.uploadedByName ?? document.uploadedBy ?? 'Unavailable'],
    ]} />}
    {chunks.length > 0 && <div className="mt-6 grid gap-3">
      <h3>Extracted text</h3>
      {chunks.map(({ chunkId, pageNumber, text }) => <section key={chunkId ?? text} className={'surface p-4 ' +
        (source?.chunkId === chunkId ? 'border-primary-300 bg-primary-50/35' : '')}>
        <h4 className="mb-2 text-xs font-semibold text-primary-800">{chunkId || 'Excerpt'}{pageNumber != null ? ' · Page ' + pageNumber : ''}</h4>
        <p className="whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">{text}</p>
      </section>)}
    </div>}
    {document && !chunks.length && <EmptyState icon={FileText} title="Extracted text unavailable"
      description={document.previewUnavailable ? 'This PDF was added in demo mode. Text extraction runs on the backend in API mode.' :
        'The document endpoint returns metadata. Relevant excerpts are available through assistant citations.'} />}
  </Overlay>;
}
