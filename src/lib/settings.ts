import type { ProviderId, Settings } from './types';
import { DEFAULT_MODELS } from './providers';

export const DEFAULT_SETTINGS: Settings = {
  provider: 'gemini',
  model: DEFAULT_MODELS.gemini,
  apiKeys: {},
  autoAnalyze: false,
  confidenceThreshold: 0.6,
};

const memoryStore: { settings: Settings } = { settings: { ...DEFAULT_SETTINGS } };

function hasChromeStorage(): boolean {
  return typeof chrome !== 'undefined' && !!chrome.storage?.local;
}

export async function loadSettings(): Promise<Settings> {
  if (!hasChromeStorage()) {
    return { ...memoryStore.settings };
  }
  const data = await chrome.storage.local.get('settings');
  const raw = data.settings as Settings | undefined;
  if (!raw) return { ...DEFAULT_SETTINGS };
  return {
    ...DEFAULT_SETTINGS,
    ...raw,
    apiKeys: { ...DEFAULT_SETTINGS.apiKeys, ...raw.apiKeys },
  };
}

export async function saveSettings(settings: Settings): Promise<void> {
  if (!hasChromeStorage()) {
    memoryStore.settings = { ...settings };
    return;
  }
  await chrome.storage.local.set({ settings });
}

export function resolveEffectiveProvider(settings: Settings): ProviderId {
  const key = settings.apiKeys[settings.provider as keyof Settings['apiKeys']];
  if (settings.provider === 'mock') return 'mock';
  if (!key || !key.trim()) return 'mock';
  return settings.provider;
}