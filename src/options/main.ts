import { DEFAULT_SETTINGS, loadSettings, saveSettings } from '../lib/settings';
import { DEFAULT_MODELS } from '../lib/providers';
import type { ProviderId } from '../lib/types';

const form = document.getElementById('settings-form') as HTMLFormElement;
const modelInput = document.getElementById('model') as HTMLInputElement;
const confidenceInput = document.getElementById('confidence') as HTMLInputElement;
const confidenceValue = document.getElementById('confidence-value')!;
const saveStatus = document.getElementById('save-status')!;

function getSelectedProvider(): ProviderId {
  const el = form.querySelector('input[name="provider"]:checked') as HTMLInputElement;
  return (el?.value ?? 'gemini') as ProviderId;
}

function updateModelDefault(): void {
  const p = getSelectedProvider();
  if (p === 'mock') {
    modelInput.value = 'mock';
    modelInput.readOnly = true;
  } else {
    modelInput.readOnly = false;
    if (!modelInput.dataset.userEdited) {
      modelInput.value = DEFAULT_MODELS[p];
    }
  }
}

form.querySelectorAll('input[name="provider"]').forEach((el) => {
  el.addEventListener('change', () => {
    modelInput.dataset.userEdited = '';
    updateModelDefault();
  });
});

modelInput.addEventListener('input', () => {
  modelInput.dataset.userEdited = '1';
});

confidenceInput.addEventListener('input', () => {
  confidenceValue.textContent = confidenceInput.value;
});

async function loadForm(): Promise<void> {
  const s = await loadSettings();
  const providerInput = form.querySelector(
    `input[name="provider"][value="${s.provider}"]`,
  ) as HTMLInputElement;
  if (providerInput) providerInput.checked = true;
  modelInput.value = s.model;
  modelInput.dataset.userEdited = '1';
  (document.getElementById('api-gemini') as HTMLInputElement).value = s.apiKeys.gemini ?? '';
  (document.getElementById('api-openai') as HTMLInputElement).value = s.apiKeys.openai ?? '';
  (document.getElementById('api-anthropic') as HTMLInputElement).value =
    s.apiKeys.anthropic ?? '';
  (document.getElementById('api-hotpepper') as HTMLInputElement).value =
    s.hotpepperApiKey ?? '';
  (document.getElementById('auto-analyze') as HTMLInputElement).checked = s.autoAnalyze;
  confidenceInput.value = String(s.confidenceThreshold);
  confidenceValue.textContent = String(s.confidenceThreshold);
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  void (async () => {
    const provider = getSelectedProvider();
    await saveSettings({
      ...DEFAULT_SETTINGS,
      provider,
      model: modelInput.value.trim() || DEFAULT_SETTINGS.model,
      apiKeys: {
        gemini: (document.getElementById('api-gemini') as HTMLInputElement).value.trim(),
        openai: (document.getElementById('api-openai') as HTMLInputElement).value.trim(),
        anthropic: (document.getElementById('api-anthropic') as HTMLInputElement).value.trim(),
      },
      hotpepperApiKey: (document.getElementById('api-hotpepper') as HTMLInputElement).value.trim(),
      autoAnalyze: (document.getElementById('auto-analyze') as HTMLInputElement).checked,
      confidenceThreshold: parseFloat(confidenceInput.value) || 0.6,
    });
    saveStatus.textContent = '保存しました';
    setTimeout(() => {
      saveStatus.textContent = '';
    }, 3000);
  })();
});

void loadForm();