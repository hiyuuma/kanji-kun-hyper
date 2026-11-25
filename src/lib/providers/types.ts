export interface AnalyzeInput {
  text: string;
  imageUrls: string[];
  pageTitle: string;
  pageUrl: string;
}

export interface LLMProvider {
  id: string;
  analyze(input: AnalyzeInput, apiKey: string, model: string): Promise<unknown>;
}

export type FetchFn = typeof globalThis.fetch;