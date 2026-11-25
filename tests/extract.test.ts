import { describe, expect, it } from 'vitest';
import { cleanPageText, contentHash } from '../src/lib/extract';

describe('extract', () => {
  it('removes quoted lines and signature', () => {
    const raw = `飲み会の件です。

> 以前のメール引用

本文だけ残る

--
よろしくお願いします
田中`;
    const out = cleanPageText(raw);
    expect(out).not.toMatch(/^>/m);
    expect(out).not.toContain('よろしくお願いします');
    expect(out).toContain('飲み会');
  });

  it('truncates to 6000 chars', () => {
    const raw = 'あ'.repeat(8000);
    expect(cleanPageText(raw).length).toBe(6000);
  });

  it('contentHash is stable', () => {
    expect(contentHash('test')).toBe(contentHash('test'));
    expect(contentHash('a')).not.toBe(contentHash('b'));
  });
});