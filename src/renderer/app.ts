import { Hamster } from './hamster';
import { SpeechBubble } from './speech-bubble';

const hamsterEl = document.getElementById('hamster-container')!;
const speechBubbleEl = document.getElementById('speech-bubble')!;
const setupScreen = document.getElementById('setup-screen')!;
const mainUi = document.getElementById('main-ui')!;
const saveKeyBtn = document.getElementById('save-key-btn')!;
const promptInput = document.getElementById('prompt-input') as HTMLInputElement;
const sendBtn = document.getElementById('send-btn')!;
const inputArea = document.getElementById('input-area')!;
const waitingDots = document.getElementById('waiting-dots')!;
const body = document.body;
const settingsPanel = document.getElementById('settings-panel')!;
const saveSettingsBtn = document.getElementById('save-settings-btn')!;
const closeSettingsBtn = document.getElementById('close-settings-btn')!;

const hamster = new Hamster(hamsterEl);
const speechBubble = new SpeechBubble(speechBubbleEl);

let isProcessing = false;
let lastScreenshot: string | null = null;

let isDragging = false;
let dragStartX = 0, dragStartY = 0;
let dragThresholdMet = false;
const DRAG_THRESHOLD = 5;

async function captureAndAnalyze(prompt?: string) {
  if (isProcessing) return;
  isProcessing = true;

  const isFollowUp = !!prompt && speechBubble.hasContent();
  console.log('[app] captureAndAnalyze triggered', { prompt: prompt?.slice(0, 50), isFollowUp, hasLastScreenshot: !!lastScreenshot });

  waitingDots.classList.remove('hidden');
  speechBubble.showLoading(isFollowUp);

  const result = await window.api.captureScreen(prompt);

  waitingDots.classList.add('hidden');

  if (result.success && result.response) {
    if (result.imageBase64) {
      lastScreenshot = result.imageBase64;
    }
    if (isFollowUp) {
      speechBubble.appendFollowUp(prompt!, result.response, result.providerUsed);
    } else {
      speechBubble.show(result.response, result.providerUsed);
    }
  } else {
    speechBubble.show(result.error || 'Something went wrong', undefined, true);
  }

  isProcessing = false;
}

hamster.onClick(() => {
  if (dragThresholdMet) return;
  inputArea.classList.remove('hidden');
  promptInput.focus();
});

hamsterEl.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  isDragging = true;
  dragThresholdMet = false;
  dragStartX = e.clientX;
  dragStartY = e.clientY;
  body.classList.add('is-dragging');
  hamsterEl.style.animation = 'none';
});

document.addEventListener('mousemove', (e) => {
  if (!isDragging) return;
  const dx = e.clientX - dragStartX;
  const dy = e.clientY - dragStartY;
  dragStartX = e.clientX;
  dragStartY = e.clientY;

  if (!dragThresholdMet && (Math.abs(dx) > DRAG_THRESHOLD || Math.abs(dy) > DRAG_THRESHOLD)) {
    dragThresholdMet = true;
  }

  if (dragThresholdMet) {
    window.api.dragWindow(dx, dy);
  }
});

document.addEventListener('mouseup', () => {
  if (!isDragging) return;
  isDragging = false;
  body.classList.remove('is-dragging');
  hamsterEl.style.animation = '';
});

sendBtn.addEventListener('click', () => {
  const prompt = promptInput.value.trim();
  console.log('[app] send clicked — prompt:', prompt?.slice(0, 50), 'lastScreenshot present:', !!lastScreenshot);
  promptInput.value = '';
  inputArea.classList.add('hidden');
  captureAndAnalyze(prompt || undefined);
});

promptInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    sendBtn.click();
  }
});

promptInput.addEventListener('blur', () => {
  setTimeout(() => {
    if (!promptInput.value) {
      inputArea.classList.add('hidden');
    }
  }, 200);
});

window.api.onTriggerCapture(() => {
  console.log('[app] hotkey triggered — fresh capture');
  captureAndAnalyze();
});

window.api.onShowSettings(() => {
  openSettingsPanel();
});

const ALL_PROVIDERS = ['grok', 'groq', 'mistral', 'openrouter'] as const;
const PROVIDER_LABELS: Record<string, string> = {
  grok: 'Grok', groq: 'Groq',
  mistral: 'Mistral', openrouter: 'OpenRouter',
};
const PROVIDER_PLACEHOLDERS: Record<string, string> = {
  grok: 'xAI API key',
  groq: 'Groq API key',
  mistral: 'Mistral API key',
  openrouter: 'OpenRouter API key',
};

function getProviderKeyField(p: string): string {
  const map: Record<string, string> = {
    grok: 'grokApiKey', groq: 'groqApiKey',
    mistral: 'mistralApiKey', openrouter: 'openrouterApiKey',
  };
  return map[p] || '';
}

function getProviderKeyValue(settings: Record<string, any>, p: string): string {
  return settings[getProviderKeyField(p)] || '';
}

function buildProviderListHtml(priority: string[], values: Record<string, any>): string {
  return priority.map((p, i) => `
    <div class="provider-item" data-provider="${p}">
      <div class="provider-order">
        <button class="order-btn order-up" ${i === 0 ? 'disabled' : ''} title="Move up">▲</button>
        <span class="order-num">${i + 1}</span>
        <button class="order-btn order-down" ${i === priority.length - 1 ? 'disabled' : ''} title="Move down">▼</button>
      </div>
      <div class="provider-fields">
        <span class="provider-item-name">${PROVIDER_LABELS[p]}</span>
        <input type="password" class="provider-key-input" data-provider="${p}" placeholder="${PROVIDER_PLACEHOLDERS[p]}" value="${getProviderKeyValue(values, p)}" />
      </div>
    </div>
  `).join('');
}

function wireProviderList(container: HTMLElement, saveFn: () => void) {
  container.querySelectorAll('.order-up').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const item = (btn as HTMLElement).closest('.provider-item') as HTMLElement;
      const prev = item.previousElementSibling as HTMLElement;
      if (prev) {
        container.insertBefore(item, prev);
        updateOrderNumbers(container);
        saveFn();
      }
    });
  });
  container.querySelectorAll('.order-down').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const item = (btn as HTMLElement).closest('.provider-item') as HTMLElement;
      const next = item.nextElementSibling as HTMLElement;
      if (next) {
        container.insertBefore(next, item);
        updateOrderNumbers(container);
        saveFn();
      }
    });
  });
}

function updateOrderNumbers(container: HTMLElement) {
  container.querySelectorAll('.provider-item').forEach((item, i) => {
    item.querySelector('.order-num')!.textContent = String(i + 1);
    (item.querySelector('.order-up') as HTMLButtonElement).disabled = i === 0;
    (item.querySelector('.order-down') as HTMLButtonElement).disabled = i === container.children.length - 1;
  });
}

function getProviderPriorityFromList(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll('.provider-item')).map(item =>
    (item as HTMLElement).dataset.provider || ''
  ).filter(Boolean);
}

function getProviderKeysFromList(container: HTMLElement): Record<string, string> {
  const keys: Record<string, string> = {};
  container.querySelectorAll('.provider-key-input').forEach(inp => {
    const input = inp as HTMLInputElement;
    keys[input.dataset.provider || ''] = input.value.trim();
  });
  return keys;
}

async function saveCurrentSettings() {
  const priority = getProviderPriorityFromList(setupProviderList);
  const keys = getProviderKeysFromList(setupProviderList);
  const updates: Record<string, unknown> = { providerPriority: priority };
  for (const p of ALL_PROVIDERS) {
    updates[getProviderKeyField(p)] = keys[p] || undefined;
  }
  const existing = await window.api.getSettings();
  await window.api.saveSettings({ ...existing, ...updates });
}

// Setup screen provider list
const setupProviderList = document.getElementById('setup-provider-list')!;

async function renderSetupProviderList() {
  const existing = await window.api.getSettings();
  const priority = existing.providerPriority && existing.providerPriority.length > 0
    ? existing.providerPriority
    : ['grok', 'groq', 'mistral', 'openrouter'];
  setupProviderList.innerHTML = buildProviderListHtml(priority, existing);
  wireProviderList(setupProviderList, () => {});
}
renderSetupProviderList();

saveKeyBtn.addEventListener('click', async () => {
  const keys = getProviderKeysFromList(setupProviderList);
  const hasAnyKey = ALL_PROVIDERS.some(p => !!keys[p]);
  if (!hasAnyKey) {
    speechBubble.show('Please enter at least one API key!');
    return;
  }

  try {
    await saveCurrentSettings();
    setupScreen.classList.add('hidden');
    mainUi.classList.remove('hidden');
    speechBubble.show('🎉 Ready! Click me or press Ctrl+Shift+H to analyze your screen!');
  } catch {
    speechBubble.show('Failed to save settings. Try again.');
  }
});

// Settings panel
const settingsProviderList = document.getElementById('settings-provider-list')!;

async function openSettingsPanel() {
  const existing = await window.api.getSettings();
  const priority = existing.providerPriority && existing.providerPriority.length > 0
    ? existing.providerPriority
    : ['grok', 'groq', 'mistral', 'openrouter'];
  settingsProviderList.innerHTML = buildProviderListHtml(priority, existing);
  wireProviderList(settingsProviderList, () => {});
  settingsPanel.classList.remove('hidden');
}

saveSettingsBtn.addEventListener('click', async () => {
  const priority = getProviderPriorityFromList(settingsProviderList);
  const keys = getProviderKeysFromList(settingsProviderList);
  const updates: Record<string, unknown> = { providerPriority: priority };
  for (const p of ALL_PROVIDERS) {
    updates[getProviderKeyField(p)] = keys[p] || undefined;
  }
  const existing = await window.api.getSettings();
  const saved = await window.api.saveSettings({ ...existing, ...updates });
  if (saved) {
    settingsPanel.classList.add('hidden');
    speechBubble.show('✅ Settings saved!');
  } else {
    speechBubble.show('Failed to save settings.');
  }
});

closeSettingsBtn.addEventListener('click', () => {
  settingsPanel.classList.add('hidden');
});

// --- Init ---
async function initialize() {
  const settings = await window.api.getSettings();
  const priority = settings.providerPriority && settings.providerPriority.length > 0
    ? settings.providerPriority
    : ['grok', 'groq', 'mistral', 'openrouter'];
  const hasAnyKey = priority.some(p => !!(settings as Record<string, any>)[getProviderKeyField(p)]);

  if (!hasAnyKey) {
    setupScreen.classList.remove('hidden');
    mainUi.classList.add('hidden');
    renderSetupProviderList();
  } else {
    setupScreen.classList.add('hidden');
    mainUi.classList.remove('hidden');
    speechBubble.show('🐹 Ready to help! Click me or press Ctrl+Shift+H!');
  }
}

initialize();
