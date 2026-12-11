import { describe, expect, it } from 'vitest';
import { chunkPages, extractDocument } from '../src/services/documents.js';
import { parseMeasure } from '../src/services/csv.js';

import { samplePdf } from './fixtures/policyPdf.js';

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
