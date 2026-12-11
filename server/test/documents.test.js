import { describe, expect, it } from 'vitest';
import { chunkPages, extractDocument } from '../src/services/documents.js';
import { parseMeasure } from '../src/services/csv.js';

function samplePdf() {
  const stream = 'BT /F1 16 Tf 60 740 Td (Joining within thirty days.) Tj ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((object, index) => {
    const start = pdf.length;
    pdf += (index + 1) + ' 0 obj\n' + object + '\nendobj\n';
    return start;
  });
  const xref = pdf.length;
  pdf += 'xref\n0 6\n0000000000 65535 f \n' +
    offsets.map((offset) => String(offset).padStart(10, '0') + ' 00000 n \n').join('') +
    'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
  return Buffer.from(pdf);
}

describe('CSV measures and document processing', () => {
  it('normalizes immediate, days, weeks, months and unknown without guessing ranges', () => {
    expect(['immediate joining', '15 days', '2 weeks', '1 month', 'unknown'].map((value) => parseMeasure(value, true)))
      .toEqual([0, 15, 14, 30, null]);
    expect(() => parseMeasure('15-30 days', true)).toThrow('Invalid notice period');
    expect(parseMeasure('2.5 years', false)).toBe(2.5);
  });

  it('chunks normalized text with bounded overlap and extracts TXT without a page number', async () => {
    const chunks = chunkPages([{ text: 'recruitment '.repeat(200) }]);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every(({ text }) => text.length <= 1000)).toBe(true);
    expect(chunks[0].text.slice(-120)).toEqual(chunks[1].text.slice(0, 120));
    const buffer = Buffer.from('Joining   policy\r\n  text');
    const txt = await extractDocument({ originalname: 'policy.txt', mimetype: 'text/plain', buffer, size: buffer.length });
    expect(txt.chunks[0].text).toBe('Joining policy text');
    expect(txt.chunks[0].pageNumber).toBeUndefined();
  });

  it('extracts actual PDF text and page metadata and rejects mismatched signatures', async () => {
    const buffer = samplePdf();
    const pdf = await extractDocument({ originalname: 'policy.pdf', mimetype: 'application/pdf', buffer, size: buffer.length });
    expect(pdf.chunks[0]).toMatchObject({ pageNumber: 1, text: 'Joining within thirty days.' });
    await expect(extractDocument({ originalname: 'fake.pdf', mimetype: 'application/pdf',
      buffer: Buffer.from('plain text'), size: 10 })).rejects.toMatchObject({ status: 400 });
  });
});
