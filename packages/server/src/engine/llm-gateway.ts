import type { RunSettings } from '@noda/shared';

export interface LLMRequest {
  systemPrompt: string;
  userPrompt: string;
  settings: RunSettings;
  apiKey?: string;
}

export interface LLMResponse {
  content: string;
  tokensUsed: number;
  model: string;
}

/**
 * LLM Gateway — abstracts calls to OpenAI, Anthropic, or local models.
 * In production, swap this with real SDK calls.
 */
export async function callLLM(request: LLMRequest): Promise<LLMResponse> {
  const { systemPrompt, userPrompt, settings } = request;

  // ─── OpenAI-compatible endpoint ───
  const baseUrl = process.env.LLM_BASE_URL || 'https://api.openai.com/v1';
  const apiKey = request.apiKey || process.env.OPENAI_API_KEY || '';

  if (!apiKey) {
    // Return a mock response for development
    return mockLLMResponse(systemPrompt, userPrompt, settings);
  }

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: settings.model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: settings.temperature,
      max_tokens: settings.maxTokens,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`LLM API error (${response.status}): ${error}`);
  }

  const data = (await response.json()) as {
    choices: Array<{ message: { content: string } }>;
    usage: { total_tokens: number };
    model: string;
  };

  return {
    content: data.choices[0]?.message?.content || '',
    tokensUsed: data.usage?.total_tokens || 0,
    model: data.model,
  };
}

/**
 * Mock LLM for dev/testing — returns a structured placeholder.
 */
function mockLLMResponse(
  _systemPrompt: string,
  userPrompt: string,
  settings: RunSettings
): LLMResponse {
  // Attempt to detect if JSON output is requested
  const wantsJson = userPrompt.includes('JSON') || userPrompt.includes('json schema');

  const content = wantsJson
    ? JSON.stringify({
        result: `Mock output for: ${userPrompt.slice(0, 100)}`,
        status: 'success',
        generated: true,
      })
    : `# Mock Response\n\nThis is a mock response for the following task:\n\n> ${userPrompt.slice(0, 200)}\n\nModel: ${settings.model} | Temp: ${settings.temperature}\n\n---\n*In production, this would be a real LLM response.*`;

  return {
    content,
    tokensUsed: Math.floor(Math.random() * 1000) + 100,
    model: `mock-${settings.model}`,
  };
}
