import type { ProviderId } from '../types';
import { createAnthropicProvider } from './anthropic';
import { createGeminiProvider } from './gemini';
import { createMockProvider } from './mock';
import { createOpenAIProvider } from './openai';
import type { FetchFn, LLMProvider } from './types';

export const DEFAULT_MODELS: Record<Exclude<ProviderId, 'mock'>, string> = {
  gemini: 'gemini-3.5-flash-lite',
  openai: 'gpt-5.4-nano',
  anthropic: 'claude-haiku-5-5',
};

export const GEMINI_MODEL_OPTIONS = ['gemini-3.5-flash-lite', 'gemini-3.8-flash'];

export function createProvider(
  providerId: ProviderId,
  fetchImpl?: FetchFn,
): LLMProvider {
  switch (providerId) {
    case 'gemini':
      return createGeminiProvider(fetchImpl);
    case 'openai':
      return createOpenAIProvider(fetchImpl);
    case 'anthropic':
      return createAnthropicProvider(fetchImpl);
    case 'mock':
      return createMockProvider(fetchImpl);
    default:
      return createMockProvider(fetchImpl);
  }
}

export type { AnalyzeInput, LLMProvider, FetchFn } from './types';