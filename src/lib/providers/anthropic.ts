import { ANALYSIS_JSON_SCHEMA } from '../schema';
import { buildSystemPrompt, buildUserContent } from './prompt';
import type { AnalyzeInput, FetchFn, LLMProvider } from './types';

const TOOL_NAME = 'submit_nomikai_analysis';

export function createAnthropicProvider(fetchImpl: FetchFn = globalThis.fetch): LLMProvider {
  return {
    id: 'anthropic',
    async analyze(input: AnalyzeInput, apiKey: string, model: string): Promise<unknown> {
      const url = 'https://api.anthropic.com/v1/messages';
      const body = {
        model,
        max_tokens: 2048,
        system: buildSystemPrompt(),
        messages: [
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
        tools: [
          {
            name: TOOL_NAME,
            description: '飲み会解析結果をスキーマに従って返す',
            input_schema: ANALYSIS_JSON_SCHEMA,
          },
        ],
        tool_choice: { type: 'tool', name: TOOL_NAME },
      };

      const res = await fetchImpl(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        throw new Error(`Anthropic API error: ${res.status}`);
      }

      const json = (await res.json()) as {
        content?: Array<
          | { type: 'tool_use'; name: string; input: unknown }
          | { type: 'text'; text: string }
        >;
      };

      for (const block of json.content ?? []) {
        if (block.type === 'tool_use' && block.name === TOOL_NAME) {
          return block.input;
        }
      }

      const textBlock = json.content?.find((b) => b.type === 'text');
      if (textBlock && textBlock.type === 'text') {
        const match = textBlock.text.match(/\{[\s\S]*\}/);
        if (match) return JSON.parse(match[0]);
      }

      throw new Error('Anthropic: no structured output in response');
    },
  };
}