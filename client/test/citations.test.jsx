import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AnswerMarkdown } from '../src/components/assistant.jsx';

afterEach(cleanup);

it('opens only available citations and skips raw HTML, unsafe links and remote images', () => {
  const onOpen = vi.fn();
  const sources = [{ label: 'Recruitment policy', type: 'document', id: 'document:1:chunk-1' }];
  render(<AnswerMarkdown answer={'Known [1], missing [9].\n\n<script>alert(1)</script>\n\n[unsafe](javascript:alert) ![remote](https://example.com/image.png)'}
    sources={sources} onOpen={onOpen} />);
  fireEvent.click(screen.getByRole('button', { name: 'Open citation 1: Recruitment policy' }));
  expect(onOpen).toHaveBeenCalledWith(sources[0]);
  expect(screen.queryByRole('button', { name: /citation 9/ })).toBeNull();
  expect(screen.queryByRole('link')).toBeNull();
  expect(screen.queryByRole('img')).toBeNull();
});
