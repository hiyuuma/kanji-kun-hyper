import type { NomikaiAnalysis, Settings, Shop } from './types';
import { contentHash } from './extract';
import { prefilter } from './prefilter';
import { createProvider } from './providers';
import { validateAnalysis } from './schema';
import { resolveEffectiveProvider } from './settings';
import { MOCK_SHOPS } from './shops/mock-data';
import { filterShops } from './shops/filter';
import { fetchHotpepperShops } from './shops/hotpepper';
import type { FetchFn } from './providers/types';

export interface AnalyzePageInput {
  text: string;
  imageUrls: string[];
  pageTitle: string;
  pageUrl: string;
}

export type AnalyzePageResult =
  | { status: 'ok'; analysis: NomikaiAnalysis; shops: Shop[]; usedMockProvider: boolean }
  | { status: 'skipped'; reason: string }
  | { status: 'error'; message: string };

export interface CacheStore {
  get(key: string): Promise<{ analysis: NomikaiAnalysis; shops: Shop[] } | null>;
  set(key: string, value: { analysis: NomikaiAnalysis; shops: Shop[] }): Promise<void>;
}

export interface AnalyzeDeps {
  cache: CacheStore;
  fetch?: FetchFn;
}

async function callProviderOnce(
  settings: Settings,
  input: AnalyzePageInput,
  fetchImpl: FetchFn,
): Promise<unknown> {
  const effective = resolveEffectiveProvider(settings);
  const provider = createProvider(effective, fetchImpl);
  const apiKey =
    effective === 'mock'
      ? ''
      : (settings.apiKeys[effective as keyof typeof settings.apiKeys] ?? '');
  const model = settings.model;
  return await provider.analyze(
    {
      text: input.text,
      imageUrls: input.imageUrls,
      pageTitle: input.pageTitle,
      pageUrl: input.pageUrl,
    },
    apiKey,
    model,
  );
}

async function resolveShops(
  analysis: NomikaiAnalysis,
  settings: Settings,
  fetchImpl: FetchFn,
): Promise<Shop[]> {
  if (!analysis.isNomikai) return [];
  if (settings.hotpepperApiKey?.trim()) {
    try {
      const hp = await fetchHotpepperShops(analysis, settings.hotpepperApiKey.trim(), fetchImpl);
      if (hp.length > 0) return filterShops(analysis, hp);
    } catch {
      /* fall through to mock */
    }
  }
  return filterShops(analysis, MOCK_SHOPS);
}

export async function analyzePage(
  input: AnalyzePageInput,
  settings: Settings,
  deps: AnalyzeDeps,
): Promise<AnalyzePageResult> {
  const pf = prefilter(input.text);
  if (!pf.passed) {
    return {
      status: 'skipped',
      reason: '飲み会キーワードが十分に見つかりませんでした',
    };
  }

  const hash = contentHash(input.text);
  const cached = await deps.cache.get(hash);
  if (cached) {
    return {
      status: 'ok',
      analysis: cached.analysis,
      shops: cached.shops,
      usedMockProvider: resolveEffectiveProvider(settings) === 'mock',
    };
  }

  const fetchImpl = deps.fetch ?? globalThis.fetch;
  const usedMockProvider = resolveEffectiveProvider(settings) === 'mock';

  let raw = await callProviderOnce(settings, input, fetchImpl);
  let validated = validateAnalysis(raw);
  if (!validated.ok) {
    raw = await callProviderOnce(settings, input, fetchImpl);
    validated = validateAnalysis(raw);
    if (!validated.ok) {
      return {
        status: 'error',
        message: `解析結果の検証に失敗しました: ${validated.errors.join('; ')}`,
      };
    }
  }

  const analysis = validated.value;
  const shops = await resolveShops(analysis, settings, fetchImpl);
  await deps.cache.set(hash, { analysis, shops });

  return { status: 'ok', analysis, shops, usedMockProvider };
}