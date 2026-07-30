import { AIProvider, ProviderSettings } from './types';
import { GrokProvider } from './grok-provider';
import { GroqProvider } from './groq-provider';
import { MistralProvider } from './mistral-provider';
import { OpenRouterProvider } from './openrouter-provider';

export type { AIProvider, ProviderSettings } from './types';
export * from './types';

function getApiKey(provider: string, settings: ProviderSettings): string | undefined {
  switch (provider) {
    case 'grok': return settings.grokApiKey;
    case 'groq': return settings.groqApiKey;
    case 'mistral': return settings.mistralApiKey;
    case 'openrouter': return settings.openrouterApiKey;
    default: return undefined;
  }
}

function createProvider(provider: string, settings: ProviderSettings): AIProvider {
  const apiKey = getApiKey(provider, settings);
  if (!apiKey) throw new Error(`No API key configured for ${provider}`);

  switch (provider) {
    case 'grok': return new GrokProvider(apiKey, settings.grokModel, settings.grokBaseUrl);
    case 'groq': return new GroqProvider(apiKey, settings.groqModel, settings.groqBaseUrl);
    case 'mistral': return new MistralProvider(apiKey, settings.mistralModel, settings.mistralBaseUrl);
    case 'openrouter': return new OpenRouterProvider(apiKey, settings.openrouterModel, settings.openrouterBaseUrl);
    default: throw new Error(`Unknown provider: ${provider}`);
  }
}

interface FailoverEntry {
  provider: string;
  error: string;
  category: 'rate-limit' | 'auth' | 'transient' | 'config' | 'other';
}

function categorizeError(error: any, _provider: string): 'rate-limit' | 'auth' | 'transient' | 'other' {
  const status = error.statusCode || error.status || 0;
  const msg = (error.message || '').toLowerCase();

  if (status === 429 || msg.includes('429') || msg.includes('rate limit') || msg.includes('quota exceeded') || msg.includes('resource exhausted')) {
    return 'rate-limit';
  }
  if (status === 401 || status === 403 || msg.includes('401') || msg.includes('403') || msg.includes('unauthorized') || msg.includes('forbidden') || msg.includes('api key') || msg.includes('not found') && (msg.includes('key') || msg.includes('token'))) {
    return 'auth';
  }
  if (status >= 500 || status === 0 || msg.includes('timeout') || msg.includes('econnrefused') || msg.includes('econnreset') || msg.includes('network') || msg.includes('fetch failed') || msg.includes('abort')) {
    return 'transient';
  }
  return 'other';
}

function formatFailoverError(entries: FailoverEntry[]): string {
  const lines = entries.map(e =>
    `  ${e.provider}: [${e.category}] ${e.error}`
  );
  return `All AI providers failed:\n${lines.join('\n')}`;
}

export async function analyzeWithFailover(
  imageBase64: string,
  prompt: string,
  settings: ProviderSettings,
): Promise<{ text: string; providerUsed: string }> {
  const priority = settings.providerPriority && settings.providerPriority.length > 0
    ? settings.providerPriority
    : ['grok', 'groq', 'mistral', 'openrouter'];

  const entries: FailoverEntry[] = [];

  for (const providerName of priority) {
    const apiKey = getApiKey(providerName, settings);
    if (!apiKey) {
      entries.push({ provider: providerName, error: 'No API key configured', category: 'config' });
      continue;
    }

    try {
      const provider = createProvider(providerName, settings);
      const text = await provider.analyze(imageBase64, prompt);
      return { text, providerUsed: providerName };
    } catch (error: any) {
      entries.push({ provider: providerName, error: error.message || String(error), category: categorizeError(error, providerName) });
      // continue to next provider
    }
  }

  throw new Error(formatFailoverError(entries));
}
