import { ANALYSIS_JSON_SCHEMA } from '../schema';
import { buildSystemPrompt, buildUserContent } from './prompt';
import type { AnalyzeInput, FetchFn, LLMProvider } from './types';

export function createGeminiProvider(fetchImpl: FetchFn = globalThis.fetch): LLMProvider {
  return {
    id: 'gemini',
    async analyze(input: AnalyzeInput, apiKey: string, model: string): Promise<unknown> {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      const body = {
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `${buildSystemPrompt()}\n\n${buildUserContent({
                  text: input.text,
                  imageUrls: input.imageUrls,
                  pageTitle: input.pageTitle,
                  pageUrl: input.pageUrl,
                })}`,
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: ANALYSIS_JSON_SCHEMA,
        },
      };

      const res = await fetchImpl(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        throw new Error(`Gemini API error: ${res.status}`);
      }

      const json = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
      return JSON.parse(text);
    },
  };
}