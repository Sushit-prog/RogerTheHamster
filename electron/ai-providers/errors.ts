const PROVIDER_DASHBOARDS: Record<string, string> = {
  grok: 'console.x.ai',
  groq: 'console.groq.com',
  mistral: 'console.mistral.ai',
  openrouter: 'openrouter.ai/keys',
};

const KEY_FORMATS: Record<string, string> = {
  grok: "'xai-...' (starts with 'xai-')",
  groq: "'gsk_...' (starts with 'gsk_')",
  mistral: "'...' (a long alphanumeric string)",
  openrouter: "'sk-or-v1-...' (starts with 'sk-or-v1-')",
};

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function detectProvider(raw: string): string | null {
  const lower = raw.toLowerCase();
  for (const p of ['grok', 'groq', 'mistral', 'openrouter']) {
    if (lower.includes(p)) return p;
  }
  return null;
}

function errorContains(msg: string, ...patterns: string[]): boolean {
  const lower = msg.toLowerCase();
  return patterns.some(p => lower.includes(p.toLowerCase()));
}

export function friendlyErrorMessage(error: any): string {
  const msg = (error.message || error || '').toString();

  // No API key configured
  if (errorContains(msg, 'No API key configured', 'no keys configured', 'no api key found')) {
    return "No API key found for any provider. Add at least one key to your .env file (see .env.example) and restart the app.";
  }

  // Aggregated "All AI providers failed"
  if (msg.startsWith('All AI providers failed')) {
    const lines = msg.split('\n').slice(1);
    const categories = lines.map((l: string) => {
      const m = l.match(/\[(\w+)\]/);
      return m ? m[1] : null;
    }).filter(Boolean) as string[];

    const allRateLimit = categories.length > 0 && categories.every(c => c === 'rate-limit' || c === 'config');
    if (allRateLimit) {
      return "All configured AI providers are rate-limited right now. Try again in a few minutes, or check your API usage dashboards.";
    }

    const hasAuth = categories.some(c => c === 'auth');
    if (hasAuth) {
      const authLine = lines.find((l: string) => l.includes('[auth]'));
      const provider = detectProvider(authLine || '');
      if (provider) {
        return `${capitalize(provider)} rejected your API key — it may be invalid, expired, or revoked. Generate a new one from ${PROVIDER_DASHBOARDS[provider]}.`;
      }
    }

    // Check if any lines are network errors
    const hasNetwork = categories.some(c => c === 'transient');
    if (hasNetwork) {
      const netLine = lines.find((l: string) => l.includes('[transient]'));
      const provider = detectProvider(netLine || '');
      if (provider) {
        return `Couldn't reach ${capitalize(provider)}'s servers. Check your internet connection.`;
      }
      return "Couldn't reach some AI providers' servers. Check your internet connection.";
    }

    return "All configured AI providers failed. Check your API keys and internet connection, then try again.";
  }

  // Single-provider errors
  const provider = detectProvider(msg);
  const pName = provider ? capitalize(provider) : '';
  const dash = provider ? PROVIDER_DASHBOARDS[provider] : '';

  if (errorContains(msg, '401', '403', 'unauthorized', 'forbidden', 'api key', 'invalid key', 'invalid_api_key', 'auth')) {
    if (provider && dash) {
      return `${pName} rejected your API key — it may be invalid, expired, or revoked. Generate a new one from ${dash}.`;
    }
    return "A provider rejected your API key. Check that it's correct and hasn't expired.";
  }

  if (errorContains(msg, '429', 'rate limit', 'quota exceeded', 'resource exhausted', 'rate_limit')) {
    return "All configured AI providers are rate-limited right now. Try again in a few minutes, or check your API usage dashboards.";
  }

  if (errorContains(msg, 'fetch failed', 'econnrefused', 'econnreset', 'enotfound', 'network', 'timeout', 'abort', 'econnaborted')) {
    if (provider) {
      return `Couldn't reach ${pName}'s servers. Check your internet connection.`;
    }
    return "Couldn't reach a provider's servers. Check your internet connection.";
  }

  if (errorContains(msg, 'malformed', 'invalid format', 'incorrect', 'bad key', 'invalid key format', 'invalid_api_key_format')) {
    if (provider) {
      return `Your ${pName} key looks incorrectly formatted. It should look like ${KEY_FORMATS[provider]}. Double check it was pasted fully into .env.`;
    }
    return "One of your API keys looks incorrectly formatted. Check the .env.example file for the expected format.";
  }

  // Fallback
  const trimmed = msg.replace(/^All AI providers failed:\n\s*/g, '').trim();
  return `Something went wrong: ${trimmed || 'Unknown error'}`;
}
