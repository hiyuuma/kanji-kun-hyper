import { ANALYSIS_JSON_SCHEMA } from '../schema';
import { buildSystemPrompt, buildUserContent } from './prompt';
import type { AnalyzeInput, FetchFn, LLMProvider } from './types';

export function createOpenAIProvider(fetchImpl: FetchFn = globalThis.fetch): LLMProvider {
  return {
    id: 'openai',
    async analyze(input: AnalyzeInput, apiKey: string, model: string): Promise<unknown> {
      const url = 'https://api.openai.com/v1/chat/completions';
      const body = {
        model,
        messages: [
          { role: 'system', content: buildSystemPrompt() },
          {
            role: 'user',
            content: buildUserContent({
              text: input.text,
              imageUrls: input.imageUrls,
              pageTitle: input.pageTitle,
              pageUrl: input.pageUrl,
            }),
          },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: 'nomikai_analysis',
            strict: true,
            schema: ANALYSIS_JSON_SCHEMA,
          },
        },
      };

      const res = await fetchImpl(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        throw new Error(`OpenAI API error: ${res.status}`);
      }

      const json = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      const content = json.choices?.[0]?.message?.content ?? '{}';
      return JSON.parse(content);
    },
  };
}