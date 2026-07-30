import { AIProvider, SYSTEM_PROMPT, DEFAULT_MISTRAL_MODEL, DEFAULT_MISTRAL_BASE_URL } from './types';

export class MistralProvider implements AIProvider {
  private apiKey: string;
  private modelName: string;
  private baseUrl: string;

  constructor(apiKey: string, model?: string, baseUrl?: string) {
    this.apiKey = apiKey;
    this.modelName = model || DEFAULT_MISTRAL_MODEL;
    this.baseUrl = baseUrl || DEFAULT_MISTRAL_BASE_URL;
  }

  async analyze(imageBase64: string, customPrompt: string): Promise<string> {
    const prompt = customPrompt || 'Look at my screen and help me out!';

    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.modelName,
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
      throw Object.assign(new Error(`Mistral API error (${response.status}): ${body}`), { statusCode: response.status });
    }

    const data = await response.json() as {
      choices: Array<{ message: { content: string | null } }>;
    };

    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error('Mistral returned an empty response');
    }

    return content;
  }
}
