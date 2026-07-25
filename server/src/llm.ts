import type { CueEvent } from './state';

export interface LlmVerdict {
  taskId: string;
  confidence: number;
}

const VALID_TASK_IDS = ['email_draft', 'sheet_cleanup', 'prospect_research'];

const SYSTEM_PROMPT = `You classify a user's current work task from their recent browser activity.

The only possible tasks are:
- "email_draft": actively composing an email
- "sheet_cleanup": working in a spreadsheet
- "prospect_research": researching a specific person for sales outreach

Respond with JSON only: { "taskId": "<one of the three ids or unknown>", "confidence": <0.0 to 1.0> }

"unknown" is the correct answer whenever the activity does not clearly match one of the three tasks. Most browsing is not one of these tasks — when unsure, say "unknown". Never guess.`;

export function azureConfig(): { url: string; apiKey: string; model: string } | null {
  const baseUrl = process.env.AZURE_OPENAI_BASE_URL; // Azure v1 base, e.g. https://myresource.openai.azure.com/openai/v1
  const apiKey = process.env.AZURE_OPENAI_API_KEY;
  const model = process.env.AZURE_OPENAI_MODEL; // deployment name, e.g. gpt-5.5
  if (!baseUrl || !apiKey || !model) return null;
  return { url: `${baseUrl.replace(/\/+$/, '')}/chat/completions`, apiKey, model };
}

// Sends only URLs and titles from the event window. Returns null when config
// is missing, the API fails, or the response doesn't parse.
export async function classifyWithLlm(events: CueEvent[]): Promise<LlmVerdict | null> {
  const config = azureConfig();
  if (!config) return null;

  const lines = events
    .filter((e) => e.url)
    .map((e) => `${e.url} — ${e.title}`)
    .join('\n');
  if (!lines) return null;

  try {
    const res = await fetch(config.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-key': config.apiKey,
      },
      body: JSON.stringify({
        model: config.model,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: `Last 90 seconds of browsing:\n${lines}` },
        ],
      }),
    });

    if (!res.ok) {
      console.log(`[llm] API error ${res.status}: ${await res.text()}`);
      return null;
    }

    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) return null;

    const parsed = JSON.parse(content) as { taskId?: unknown; confidence?: unknown };
    if (typeof parsed.taskId !== 'string' || typeof parsed.confidence !== 'number') return null;
    if (parsed.taskId !== 'unknown' && !VALID_TASK_IDS.includes(parsed.taskId)) return null;

    return { taskId: parsed.taskId, confidence: parsed.confidence };
  } catch (err: unknown) {
    console.log('[llm] call failed:', err instanceof Error ? err.message : err);
    return null;
  }
}
