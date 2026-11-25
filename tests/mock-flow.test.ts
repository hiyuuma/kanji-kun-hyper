import { describe, expect, it } from 'vitest';
import { createProvider } from '../src/lib/providers';
import { validateAnalysis } from '../src/lib/schema';
import { filterShops } from '../src/lib/shops/filter';
import { MOCK_SHOPS } from '../src/lib/shops/mock-data';
import { DEFAULT_SETTINGS } from '../src/lib/settings';
import { analyzePage } from '../src/lib/analyze';

const SAMPLE_GMAIL = `忘年会のお知らせ

三宮駅近くで12月20日19時から飲み会を行います。
参加人数は8名、お一人様予算5,000円程度です。
焼肉が食べたいです。飲み放題希望です。`;

describe('mock flow', () => {
  it('end-to-end nomikai sample', async () => {
    const provider = createProvider('mock');
    const raw = await provider.analyze(
      {
        text: SAMPLE_GMAIL,
        imageUrls: [],
        pageTitle: '忘年会',
        pageUrl: 'https://mail.google.com/',
      },
      '',
      'mock',
    );
    const validated = validateAnalysis(raw);
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;
    expect(validated.value.isNomikai).toBe(true);
    expect(validated.value.genres).toContain('焼肉');
    expect(validated.value.station).toBe('三宮');

    const shops = filterShops(validated.value, MOCK_SHOPS);
    expect(shops.length).toBeGreaterThan(0);
    expect(shops[0].genre).toBe('焼肉');
    expect(shops.some((s) => s.nomihodai)).toBe(true);
  });

  it('non-nomikai returns empty shops', async () => {
    const provider = createProvider('mock');
    const raw = await provider.analyze(
      {
        text: '定例報告です。特に予定はありません。',
        imageUrls: [],
        pageTitle: 'report',
        pageUrl: 'https://example.com/',
      },
      '',
      'mock',
    );
    const validated = validateAnalysis(raw);
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;
    expect(validated.value.isNomikai).toBe(false);
    expect(filterShops(validated.value, MOCK_SHOPS)).toEqual([]);
  });

  it('analyzePage with mock settings', async () => {
    const cache = new Map<string, { analysis: import('../src/lib/types').NomikaiAnalysis; shops: import('../src/lib/types').Shop[] }>();
    const cacheStore = {
      async get(key: string) {
        return cache.get(key) ?? null;
      },
      async set(key: string, value: { analysis: import('../src/lib/types').NomikaiAnalysis; shops: import('../src/lib/types').Shop[] }) {
        cache.set(key, value);
      },
    };
    const settings = { ...DEFAULT_SETTINGS, provider: 'mock' as const, model: 'mock' };
    const r = await analyzePage(
      {
        text: SAMPLE_GMAIL,
        imageUrls: [],
        pageTitle: '忘年会',
        pageUrl: 'https://mail.google.com/',
      },
      settings,
      { cache: cacheStore },
    );
    expect(r.status).toBe('ok');
    if (r.status === 'ok') {
      expect(r.analysis.isNomikai).toBe(true);
      expect(r.shops.length).toBeGreaterThan(0);
    }
  });
});