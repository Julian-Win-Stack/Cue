import express from 'express';
import cors from 'cors';
import { appendFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runPipeline } from './pipeline';
import { azureConfig } from './llm';
import { lastActionByTask, type CueEvent, type EventType } from './state';

// Azure OpenAI config lives in the repo-root .env. Missing file is fine — rules-only mode.
try {
  process.loadEnvFile(
    path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '.env'),
  );
} catch {
  // no .env present
}

const PORT = 3000;
const EVENT_TYPES: EventType[] = ['activated', 'updated', 'focus', 'idle', 'heartbeat'];
const EVENTS_LOG = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'events.jsonl');

const app = express();
app.use(cors());
app.use(express.json());

function parseEvent(body: unknown): CueEvent | null {
  if (typeof body !== 'object' || body === null) return null;
  const b = body as Record<string, unknown>;
  if (
    typeof b.ts !== 'number' ||
    typeof b.url !== 'string' ||
    typeof b.title !== 'string' ||
    typeof b.type !== 'string' ||
    !EVENT_TYPES.includes(b.type as EventType)
  ) {
    return null;
  }
  const event: CueEvent = { ts: b.ts, url: b.url, title: b.title, type: b.type as EventType };
  if (b.state === 'active' || b.state === 'idle' || b.state === 'locked') event.state = b.state;
  return event;
}

app.post('/events', async (req, res) => {
  const event = parseEvent(req.body);
  if (!event) {
    res.status(400).json({ error: 'malformed event' });
    return;
  }
  appendFile(EVENTS_LOG, JSON.stringify(event) + '\n').catch((err: unknown) => {
    console.log('[events.jsonl] write failed:', err instanceof Error ? err.message : err);
  });
  const recommendation = await runPipeline(event);
  res.json(recommendation);
});

app.post('/feedback', (req, res) => {
  const b = (typeof req.body === 'object' && req.body !== null ? req.body : {}) as Record<
    string,
    unknown
  >;
  if (typeof b.taskId === 'string' && (b.action === 'accepted' || b.action === 'dismissed')) {
    lastActionByTask.set(b.taskId, b.action);
    console.log(`[feedback] ${b.taskId}: ${b.action}`);
    res.json({ ok: true });
    return;
  }
  res.status(400).json({ ok: false });
});

app.listen(PORT, () => {
  console.log(`Cue server listening on http://localhost:${PORT}`);
  if (!azureConfig()) {
    console.log(
      '[llm] Azure OpenAI env missing (AZURE_OPENAI_BASE_URL / AZURE_OPENAI_API_KEY / AZURE_OPENAI_MODEL) — LLM fallback disabled, running rules-only',
    );
  }
});
