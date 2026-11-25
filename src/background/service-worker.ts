import { analyzePage, type AnalyzePageInput, type CacheStore } from '../lib/analyze';
import { loadSettings } from '../lib/settings';

const TAB_CONTENT_PREFIX = 'tabContent:';
const CACHE_PREFIX = 'analysisCache:';

async function initSidePanel(): Promise<void> {
  await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

  chrome.action.onClicked.addListener(async (tab) => {
    if (tab.windowId === undefined) return;
    try {
      await chrome.sidePanel.open({ windowId: tab.windowId });
    } catch {
      /* side panel may already be open */
    }
  });
}

void initSidePanel();

interface StoredTabPayload {
  url: string;
  title: string;
  text: string;
  images: { src: string; alt: string }[];
  prefilter: import('../lib/prefilter').PrefilterResult;
}

function tabContentKey(tabId: number): string {
  return `${TAB_CONTENT_PREFIX}${tabId}`;
}

function makeSessionCache(): CacheStore {
  return {
    async get(key) {
      const data = await chrome.storage.session.get(`${CACHE_PREFIX}${key}`);
      const v = data[`${CACHE_PREFIX}${key}`] as
        | { analysis: import('../lib/types').NomikaiAnalysis; shops: import('../lib/types').Shop[] }
        | undefined;
      return v ?? null;
    },
    async set(key, value) {
      await chrome.storage.session.set({ [`${CACHE_PREFIX}${key}`]: value });
    },
  };
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    const tabId = sender.tab?.id;

    if (message.type === 'PAGE_CONTENT' && tabId !== undefined) {
      const payload = message.payload as StoredTabPayload;
      await chrome.storage.session.set({ [tabContentKey(tabId)]: payload });
      sendResponse({ ok: true });
      return;
    }

    if (message.type === 'GET_STORED_TAB' && typeof message.tabId === 'number') {
      const data = await chrome.storage.session.get(tabContentKey(message.tabId));
      const stored = data[tabContentKey(message.tabId)] as StoredTabPayload | undefined;
      sendResponse({ ok: true, payload: stored ?? null });
      return;
    }

    if (message.type === 'ANALYZE' && typeof message.tabId === 'number') {
      const data = await chrome.storage.session.get(tabContentKey(message.tabId));
      const stored = data[tabContentKey(message.tabId)] as StoredTabPayload | undefined;
      if (!stored) {
        sendResponse({ ok: false, error: 'ページ内容が未取得です。ページを再読み込みしてください。' });
        return;
      }

      const settings = await loadSettings();
      const input: AnalyzePageInput = {
        text: stored.text,
        imageUrls: stored.images.map((i) => (i.alt ? `${i.src} (${i.alt})` : i.src)),
        pageTitle: stored.title,
        pageUrl: stored.url,
      };

      const result = await analyzePage(input, settings, { cache: makeSessionCache() });

      if (result.status === 'ok') {
        const { analysis } = result;
        if (
          analysis.isNomikai &&
          analysis.confidence >= settings.confidenceThreshold
        ) {
          try {
            await chrome.action.setBadgeText({ text: '🍺', tabId: message.tabId });
            await chrome.action.setBadgeBackgroundColor({ color: '#2563eb', tabId: message.tabId });
          } catch {
            await chrome.action.setBadgeText({ text: '!', tabId: message.tabId });
          }
        }
        sendResponse({ ok: true, result });
        return;
      }

      if (result.status === 'skipped') {
        sendResponse({ ok: true, result });
        return;
      }

      sendResponse({ ok: false, error: result.message, result });
      return;
    }

    sendResponse({ ok: false, error: 'unknown message type' });
  })();

  return true;
});