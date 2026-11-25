import { describe, expect, it } from 'vitest';
import { prefilter } from '../src/lib/prefilter';

describe('prefilter', () => {
  it('passes nomikai-style email', () => {
    const text = `忘年会のお知らせです。
12月20日19時から三宮で飲み会を行います。
居酒屋で飲み放題希望です。`;
    const r = prefilter(text);
    expect(r.passed).toBe(true);
    expect(r.matchedKeywords.length).toBeGreaterThanOrEqual(2);
  });

  it('does not pass routine business email', () => {
    const text = `お疲れ様です。
来週の定例ミーティングの資料を添付しました。
ご確認ください。`;
    const r = prefilter(text);
    expect(r.passed).toBe(false);
  });
});