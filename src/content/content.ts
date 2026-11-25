import { cleanPageText } from '../lib/extract';
import { prefilter } from '../lib/prefilter';

export interface PageExtract {
  url: string;
  title: string;
  text: string;
  images: { src: string; alt: string }[];
}

function extractGmailBody(): string {
  const nodes = document.querySelectorAll('.a3s.aiL, .a3s');
  if (nodes.length > 0) {
    const parts: string[] = [];
    nodes.forEach((el) => parts.push((el as HTMLElement).innerText));
    return parts.join('\n');
  }
  return document.body?.innerText ?? '';
}

function extractImages(): { src: string; alt: string }[] {
  const imgs = Array.from(document.querySelectorAll('img'));
  const out: { src: string; alt: string }[] = [];
  for (const img of imgs) {
    if (out.length >= 3) break;
    const el = img as HTMLImageElement;
    if (el.naturalWidth > 0 && el.naturalWidth < 200) continue;
    const src = el.src;
    if (!src || src.startsWith('data:')) continue;
    out.push({ src, alt: el.alt ?? '' });
  }
  return out;
}

export function extractPageContent(): PageExtract {
  const isGmail = location.hostname === 'mail.google.com';
  const rawText = isGmail ? extractGmailBody() : (document.body?.innerText ?? '');
  return {
    url: location.href,
    title: document.title,
    text: cleanPageText(rawText),
    images: extractImages(),
  };
}

async function publishContent(): Promise<void> {
  const content = extractPageContent();
  const pf = prefilter(content.text);
  await chrome.runtime.sendMessage({
    type: 'PAGE_CONTENT',
    payload: { ...content, prefilter: pf },
  });
}

void publishContent();

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    if (message.type === 'GET_PAGE_CONTENT') {
      const content = extractPageContent();
      const pf = prefilter(content.text);
      sendResponse({ ok: true, payload: { ...content, prefilter: pf } });
      return;
    }
    sendResponse({ ok: false });
  })();
  return true;
});