import { describe, expect, it, vi } from 'vitest';
import { createGeminiProvider } from '../src/lib/providers/gemini';
import { createOpenAIProvider } from '../src/lib/providers/openai';
import { createAnthropicProvider } from '../src/lib/providers/anthropic';

const input = {
  text: '忘年会 三宮 焼肉',
  imageUrls: [],
  pageTitle: 't',
  pageUrl: 'https://mail.google.com/',
};

const validPayload = {
  isNomikai: true,
  confidence: 0.9,
  dateText: null,
  timeText: null,
  area: null,
  station: '三宮',
  partySize: null,
  budgetPerPerson: null,
  genres: ['焼肉'],
  wantsNomihodai: false,
  wantsPrivateRoom: false,
  occasion: '忘年会',
  reason: 'ok',
};

describe('providers', () => {
  it('gemini request shape and parse', async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toContain('generativelanguage.googleapis.com');
      expect(url).toContain('generateContent');
      const headers = init?.headers as Record<string, string>;
      expect(headers['x-goog-api-key']).toBe('key-g');
      const body = JSON.parse(String(init?.body));
      expect(body.generationConfig.responseMimeType).toBe('application/json');
      return new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: JSON.stringify(validPayload) }] } }],
        }),
        { status: 200 },
      );
    });
    const p = createGeminiProvider(fetchMock as typeof fetch);
    const out = await p.analyze(input, 'key-g', 'gemini-3.5-flash-lite');
    expect(out).toEqual(validPayload);
  });

  it('openai request shape and parse', async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toBe('https://api.openai.com/v1/chat/completions');
      const headers = init?.headers as Record<string, string>;
      expect(headers.Authorization).toBe('Bearer key-o');
      const body = JSON.parse(String(init?.body));
      expect(body.response_format.type).toBe('json_schema');
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify(validPayload) } }],
        }),
        { status: 200 },
      );
    });
    const p = createOpenAIProvider(fetchMock as typeof fetch);
    const out = await p.analyze(input, 'key-o', 'gpt-5.4-nano');
    expect(out).toEqual(validPayload);
  });

  it('anthropic request shape and tool_use parse', async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toBe('https://api.anthropic.com/v1/messages');
      const headers = init?.headers as Record<string, string>;
      expect(headers['x-api-key']).toBe('key-a');
      expect(headers['anthropic-version']).toBe('2023-06-01');
      expect(headers['anthropic-dangerous-direct-browser-access']).toBe('true');
      const body = JSON.parse(String(init?.body));
      expect(body.tool_choice.name).toBe('submit_nomikai_analysis');
      return new Response(
        JSON.stringify({
          content: [{ type: 'tool_use', name: 'submit_nomikai_analysis', input: validPayload }],
        }),
        { status: 200 },
      );
    });
    const p = createAnthropicProvider(fetchMock as typeof fetch);
    const out = await p.analyze(input, 'key-a', 'claude-haiku-5-5');
    expect(out).toEqual(validPayload);
  });
});