import { extname, win32 } from 'node:path';
import { PDFParse } from 'pdf-parse';
import Document from '../models/Document.js';
import { HttpError } from '../utils/http.js';

const maxPages = 100;
const maxText = 200_000;
const chunkSize = 1000;
const overlap = 120;

export function chunkPages(pages) {
  const chunks = [];
  let length = 0;
  for (const { pageNumber, text } of pages) {
    const normalized = text.normalize('NFKC').replace(/\s+/g, ' ').trim();
    length += normalized.length;
    if (length > maxText) throw new HttpError(413, 'Document has too much extractable text');
    for (let start = 0; start < normalized.length;) {
      let end = Math.min(start + chunkSize, normalized.length);
      if (end < normalized.length) {
        const space = normalized.lastIndexOf(' ', end);
        if (space > start + 800) end = space;
      }
      const chunkIndex = chunks.length;
      if (chunkIndex >= 250) throw new HttpError(413, 'Document has too many text chunks');
      chunks.push({ chunkId: 'chunk-' + (chunkIndex + 1), text: normalized.slice(start, end), pageNumber, chunkIndex });
      if (end === normalized.length) break;
      start = end - overlap;
    }
  }
  return chunks;
}

export async function extractDocument(file) {
  const filename = win32.basename(file.originalname).replace(/[\x00-\x1f\x7f]/g, '').slice(0, 240);
  const extension = extname(filename).toLowerCase();
  const pdf = file.buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  let mimeType;
  let pages;

  if (pdf && extension === '.pdf' && ['application/pdf', 'application/octet-stream'].includes(file.mimetype)) {
    mimeType = 'application/pdf';
    const parser = new PDFParse({ data: new Uint8Array(file.buffer), isEvalSupported: false,
      useSystemFonts: false, stopAtErrors: true });
    try {
      const info = await parser.getInfo();
      if (info.total > maxPages) throw new HttpError(413, 'PDF exceeds 100 pages');
      const result = await parser.getText();
      pages = result.pages.map(({ num, text }) => ({ pageNumber: num, text }));
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new HttpError(400, 'Unable to extract text from this PDF');
    } finally {
      await parser.destroy().catch(() => {});
    }
  } else if (!pdf && extension === '.txt' && ['text/plain', 'application/octet-stream'].includes(file.mimetype)) {
    mimeType = 'text/plain';
    let text;
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(file.buffer); }
    catch { throw new HttpError(400, 'TXT files must be UTF-8 text'); }
    if (/[\x00-\x08\x0e-\x1f]/.test(text)) throw new HttpError(400, 'Invalid text document');
    pages = [{ text }];
  } else {
    throw new HttpError(400, 'Upload a PDF or UTF-8 TXT document');
  }

  const chunks = chunkPages(pages);
  if (!chunks.length) throw new HttpError(400, pdf ? 'PDF has no extractable text. Scanned PDFs require OCR.' : 'Document is empty');
  return { filename, mimeType, size: file.size, chunks, chunkCount: chunks.length };
}

const stopWords = new Set('a an the of to for by and or is are in on at do does can could would how what which when who about with i me we our must be'.split(' '));
function tokens(value) {
  return (value.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter((token) => token.length > 1 && !stopWords.has(token));
}

export async function searchDocuments(query, limit = 4) {
  const terms = [...new Set(tokens(query))].slice(0, 30);
  if (!terms.length) return [];
  const best = [];
  const cursor = Document.find().select('filename +chunks').sort({ createdAt: -1 }).lean().cursor();
  for await (const doc of cursor) {
    for (const chunk of doc.chunks) {
      const words = new Set(tokens(chunk.text));
      const score = terms.reduce((total, term) => total + Number(words.has(term)), 0);
      if (!score) continue;
      const { chunkId, text, pageNumber } = chunk;
      const recordId = String(doc._id);
      best.push({ score, source: { id: 'document:' + recordId + ':' + chunkId, type: 'document',
        label: doc.filename, recordId, chunkId, ...(pageNumber && { pageNumber }), excerpt: text } });
      best.sort((a, b) => b.score - a.score);
      if (best.length > limit) best.pop();
    }
  }
  return best.map(({ source }) => source);
}
