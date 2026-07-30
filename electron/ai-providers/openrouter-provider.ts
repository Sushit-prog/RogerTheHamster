import { AIProvider, SYSTEM_PROMPT, DEFAULT_OPENROUTER_MODEL, DEFAULT_OPENROUTER_BASE_URL } from './types';

const VISION_FALLBACK_MODEL = 'google/gemini-2.0-flash-exp:free';

export class OpenRouterProvider implements AIProvider {
  private apiKey: string;
  private modelName: string;
  private baseUrl: string;

  constructor(apiKey: string, model?: string, baseUrl?: string) {
    this.apiKey = apiKey;
    this.modelName = model || DEFAULT_OPENROUTER_MODEL;
    this.baseUrl = baseUrl || DEFAULT_OPENROUTER_BASE_URL;
  }

  async analyze(imageBase64: string, customPrompt: string): Promise<string> {
    const prompt = customPrompt || 'Look at my screen and help me out!';

    const modelsToTry = [this.modelName, VISION_FALLBACK_MODEL];
    let lastError: Error | null = null;

    for (const model of modelsToTry) {
      try {
        return await this.callModel(model, prompt, imageBase64);
      } catch (error: any) {
        lastError = error;
        const msg = (error.message || '').toLowerCase();
        if (!msg.includes('does not support image input') && !msg.includes('image input')) {
          throw error;
        }
      }
    }

    throw lastError || new Error('OpenRouter returned an empty response');
  }

  private async callModel(model: string, prompt: string, imageBase64: string): Promise<string> {
    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
        'HTTP-Referer': 'https://github.com/HamsterRoger',
        'X-Title': 'HamsterRoger',
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              {
                type: 'image_url',
                image_url: { url: `data:image/png;base64,${imageBase64}` },
              },
            ],
          },
        ],
        max_tokens: 1024,
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      throw Object.assign(new Error(`OpenRouter API error (${response.status}): ${body}`), { statusCode: response.status });
    }

    const data = await response.json() as {
      choices: Array<{ message: { content: string | null } }>;
    };

    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error('OpenRouter returned an empty response');
    }

    return content;
  }
}
