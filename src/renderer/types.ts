export type ProviderType = 'grok' | 'groq' | 'mistral' | 'openrouter';

export interface ApiResponse {
  success: boolean;
  response?: string;
  error?: string;
  imageBase64?: string;
  providerUsed?: string;
}

export interface AppSettings {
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
  hotkey?: string;
}

export interface ElectronAPI {
  captureScreen: (prompt?: string, imageBase64?: string) => Promise<ApiResponse>;
  onTriggerCapture: (callback: () => void) => void;
  onShowSettings: (callback: () => void) => void;
  getSettings: () => Promise<AppSettings>;
  saveSettings: (settings: Record<string, unknown>) => Promise<boolean>;
  dragWindow: (dx: number, dy: number) => void;
}

declare global {
  interface Window {
    api: ElectronAPI;
  }
}
