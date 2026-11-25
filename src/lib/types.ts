export interface NomikaiAnalysis {
  isNomikai: boolean;
  confidence: number;
  dateText: string | null;
  timeText: string | null;
  area: string | null;
  station: string | null;
  partySize: number | null;
  budgetPerPerson: number | null;
  genres: string[];
  wantsNomihodai: boolean;
  wantsPrivateRoom: boolean;
  occasion: string | null;
  reason: string;
}

export interface Shop {
  id: string;
  name: string;
  genre: string;
  area: string;
  station: string;
  budgetText: string;
  budgetAvg: number | null;
  nomihodai: boolean;
  privateRoom: boolean;
  photoUrl: string;
  url: string;
  catchCopy: string;
}

export type ProviderId = 'gemini' | 'openai' | 'anthropic' | 'mock';

export interface Settings {
  provider: ProviderId;
  model: string;
  apiKeys: {
    gemini?: string;
    openai?: string;
    anthropic?: string;
  };
  hotpepperApiKey?: string;
  autoAnalyze: boolean;
  confidenceThreshold: number;
}