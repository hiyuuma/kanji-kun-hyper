import { loadSettings, resolveEffectiveProvider } from '../lib/settings';
import type { NomikaiAnalysis, Shop } from '../lib/types';

const pageTitleEl = document.getElementById('page-title')!;
const pageUrlEl = document.getElementById('page-url')!;
const prefilterStatusEl = document.getElementById('prefilter-status')!;
const prefilterKeywordsEl = document.getElementById('prefilter-keywords')!;
const analyzeBtn = document.getElementById('analyze-btn') as HTMLButtonElement;
const modeNoteEl = document.getElementById('mode-note')!;
const resultSection = document.getElementById('result-section')!;
const errorSection = document.getElementById('error-section')!;
const errorTextEl = document.getElementById('error-text')!;
const summaryEl = document.getElementById('summary')!;
const shopListEl = document.getElementById('shop-list')!;

document.getElementById('open-options')!.addEventListener('click', () => {
  void chrome.runtime.openOptionsPage();
});

interface TabPayload {
  url: string;
  title: string;
  text: string;
  prefilter: { passed: boolean; matchedKeywords: string[]; score: number };
}

let currentTabId: number | null = null;
let currentPayload: TabPayload | null = null;

async function getActiveTabId(): Promise<number | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab?.id ?? null;
}

function renderPrefilter(payload: TabPayload | null): void {
  if (!payload) {
    prefilterStatusEl.textContent = 'ページ内容を取得できませんでした。';
    prefilterKeywordsEl.textContent = '';
    analyzeBtn.disabled = true;
    return;
  }
  pageTitleEl.textContent = payload.title;
  pageUrlEl.textContent = payload.url;
  if (payload.prefilter.passed) {
    prefilterStatusEl.textContent = `飲み会の可能性あり（スコア: ${payload.prefilter.score}）`;
    analyzeBtn.disabled = false;
  } else {
    prefilterStatusEl.textContent =
      '飲み会キーワードが少ないため、解析はスキップされます（ボタンは無効）。';
    analyzeBtn.disabled = true;
  }
  prefilterKeywordsEl.textContent =
    payload.prefilter.matchedKeywords.length > 0
      ? `キーワード: ${payload.prefilter.matchedKeywords.join('、')}`
      : '';
}

function renderSummary(analysis: NomikaiAnalysis): void {
  summaryEl.innerHTML = '';
  const rows: [string, string][] = [
    ['飲み会', analysis.isNomikai ? 'はい' : 'いいえ'],
    ['確信度', `${Math.round(analysis.confidence * 100)}%`],
    ['日時', [analysis.dateText, analysis.timeText].filter(Boolean).join(' ') || '—'],
    ['エリア', analysis.area ?? analysis.station ?? '—'],
    ['人数', analysis.partySize != null ? `${analysis.partySize}名` : '—'],
    ['予算（1人）', analysis.budgetPerPerson != null ? `${analysis.budgetPerPerson}円` : '—'],
    ['ジャンル', analysis.genres.length ? analysis.genres.join('、') : '—'],
    ['飲み放題', analysis.wantsNomihodai ? '希望' : '—'],
    ['個室', analysis.wantsPrivateRoom ? '希望' : '—'],
    ['行事', analysis.occasion ?? '—'],
    ['理由', analysis.reason],
  ];
  for (const [k, v] of rows) {
    const dt = document.createElement('dt');
    dt.textContent = k;
    const dd = document.createElement('dd');
    dd.textContent = v;
    summaryEl.append(dt, dd);
  }
}

function renderShops(shops: Shop[]): void {
  shopListEl.innerHTML = '';
  if (shops.length === 0) {
    shopListEl.innerHTML = '<li>候補店がありません</li>';
    return;
  }
  for (const shop of shops) {
    const li = document.createElement('li');
    li.className = 'shop-item';
    const img = document.createElement('img');
    img.src = shop.photoUrl;
    img.alt = shop.name;
    const body = document.createElement('div');
    body.className = 'shop-body';
    const name = document.createElement('p');
    name.className = 'shop-name';
    name.textContent = shop.name;
    const meta = document.createElement('p');
    meta.className = 'muted';
    meta.textContent = `${shop.genre} · ${shop.budgetText || '予算不明'} · ${shop.station}駅`;
    const badges = document.createElement('div');
    badges.className = 'badges';
    if (shop.nomihodai) {
      const b = document.createElement('span');
      b.className = 'badge';
      b.textContent = '飲み放題';
      badges.append(b);
    }
    if (shop.privateRoom) {
      const b = document.createElement('span');
      b.className = 'badge';
      b.textContent = '個室';
      badges.append(b);
    }
    const link = document.createElement('a');
    link.className = 'shop-link';
    link.href = shop.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = '予約・詳細を開く';
    body.append(name, meta, badges, link);
    li.append(img, body);
    shopListEl.append(li);
  }
}

async function refreshModeNote(): Promise<void> {
  const settings = await loadSettings();
  const effective = resolveEffectiveProvider(settings);
  if (effective === 'mock') {
    modeNoteEl.textContent =
      'モックモードで動作中です（APIキー未設定または mock 選択）。設定画面でキーを入力できます。';
  } else {
    modeNoteEl.textContent = `プロバイダ: ${settings.provider} / モデル: ${settings.model}`;
  }
}

async function loadStoredPayload(tabId: number): Promise<void> {
  const res = await chrome.runtime.sendMessage({ type: 'GET_STORED_TAB', tabId });
  if (res?.ok && res.payload) {
    currentPayload = res.payload as TabPayload;
    renderPrefilter(currentPayload);
    return;
  }

  try {
    const tabRes = await chrome.tabs.sendMessage(tabId, { type: 'GET_PAGE_CONTENT' });
    if (tabRes?.ok && tabRes.payload) {
      currentPayload = tabRes.payload as TabPayload;
      renderPrefilter(currentPayload);
    } else {
      renderPrefilter(null);
    }
  } catch {
    renderPrefilter(null);
  }
}

async function runAnalyze(): Promise<void> {
  if (currentTabId === null) return;
  errorSection.classList.add('hidden');
  analyzeBtn.disabled = true;
  analyzeBtn.textContent = '解析中…';
  try {
    const res = await chrome.runtime.sendMessage({ type: 'ANALYZE', tabId: currentTabId });
    if (!res?.ok) {
      errorTextEl.textContent = res?.error ?? '解析に失敗しました';
      errorSection.classList.remove('hidden');
      return;
    }
    const result = res.result;
    if (result.status === 'skipped') {
      errorTextEl.textContent = result.reason;
      errorSection.classList.remove('hidden');
      return;
    }
    if (result.status === 'error') {
      errorTextEl.textContent = result.message;
      errorSection.classList.remove('hidden');
      return;
    }
    resultSection.classList.remove('hidden');
    renderSummary(result.analysis);
    renderShops(result.shops);
    if (result.usedMockProvider) {
      modeNoteEl.textContent = 'モックモードで解析しました。';
    }
  } finally {
    analyzeBtn.textContent = '解析する';
    if (currentPayload?.prefilter.passed) analyzeBtn.disabled = false;
  }
}

analyzeBtn.addEventListener('click', () => {
  void runAnalyze();
});

async function init(): Promise<void> {
  await refreshModeNote();
  currentTabId = await getActiveTabId();
  if (currentTabId === null) {
    renderPrefilter(null);
    return;
  }
  await loadStoredPayload(currentTabId);

  const settings = await loadSettings();
  if (settings.autoAnalyze && currentPayload?.prefilter.passed) {
    await runAnalyze();
  }
}

void init();