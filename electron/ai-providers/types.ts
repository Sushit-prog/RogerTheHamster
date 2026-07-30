export interface AIProvider {
  analyze(imageBase64: string, prompt: string): Promise<string>;
}

export type ProviderType = 'grok' | 'groq' | 'mistral' | 'openrouter';

export interface ProviderSettings {
  providerPriority?: string[];
  grokApiKey?: string;
  groqApiKey?: string;
  mistralApiKey?: string;
  openrouterApiKey?: string;
  grokModel?: string;
  groqModel?: string;
  mistralModel?: string;
  openrouterModel?: string;
  grokBaseUrl?: string;
  groqBaseUrl?: string;
  mistralBaseUrl?: string;
  openrouterBaseUrl?: string;
}

export const ALL_PROVIDERS = ['grok', 'groq', 'mistral', 'openrouter'] as const;

export const PROVIDER_LABELS: Record<string, string> = {
  grok: 'Grok',
  groq: 'Groq',
  mistral: 'Mistral',
  openrouter: 'OpenRouter',
};

export const PROVIDER_HINTS: Record<string, string> = {
  grok: 'Get a key at console.x.ai',
  groq: 'Get a free key at console.groq.com',
  mistral: 'Get a key at console.mistral.ai',
  openrouter: 'Get a key at openrouter.ai/keys',
};
export const DEFAULT_GROK_MODEL = 'grok-2-vision-latest';
export const DEFAULT_GROK_BASE_URL = 'https://api.x.ai/v1';
export const DEFAULT_GROQ_MODEL = 'llama-4-scout';
export const DEFAULT_GROQ_BASE_URL = 'https://api.groq.com/openai/v1';
export const DEFAULT_MISTRAL_MODEL = 'pixtral-12b-2409';
export const DEFAULT_MISTRAL_BASE_URL = 'https://api.mistral.ai/v1';
export const DEFAULT_OPENROUTER_MODEL = 'openrouter/free';
export const DEFAULT_OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';

export const SYSTEM_PROMPT = `You are HamsterRoger, a cute and helpful AI hamster companion. You watch the user's screen and assist them.

When analyzing a screenshot:
1. First, describe what you see briefly
2. If there's code, look for bugs, errors, or improvements
3. If there's an error message, explain it and suggest fixes
4. If it's a UI, explain what the user is looking at
5. Keep responses concise and friendly (2-4 sentences max)
6. Use occasional emojis to show your hamster personality`;
