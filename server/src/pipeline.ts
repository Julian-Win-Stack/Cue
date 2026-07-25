import {
  eventWindow,
  lastFiredByTask,
  lastActionByTask,
  toolLastFocused,
  lastLlmCallAt,
  setLastLlmCallAt,
  type CueEvent,
  type Recommendation,
} from './state';
import { runRules } from './rules';
import { classifyWithLlm } from './llm';
import { extractSlots, fillTemplate } from './prompts';
import tools from '../tools.json';

// Demo-day tunables. All time values in ms.
const WINDOW_MS = 90_000;
const TOOL_FOCUSED_GATE_MS = 30_000; // spec said 5 min; owner chose 30s so a 3-task demo can run back-to-back
const COOLDOWN_DISMISSED_MS = 60 * 60_000;
const COOLDOWN_DEFAULT_MS = 20 * 60_000;
const LLM_MIN_INTERVAL_MS = 60_000;
const LLM_CONFIDENCE_MIN = 0.7;

function log(msg: string): void {
  console.log(`[pipeline] ${msg}`);
}

export async function runPipeline(event: CueEvent): Promise<Recommendation | null> {
  // 1. Append + trim the window.
  eventWindow.push(event);
  const cutoff = event.ts - WINDOW_MS;
  while (eventWindow.length > 0 && eventWindow[0].ts < cutoff) eventWindow.shift();
  log(`${event.type} ${event.url || '(no url)'} | window=${eventWindow.length}`);

  // Idle and focus-loss events carry no URL — they exist for the log, not for decisions.
  if (!event.url) {
    log('stop: event has no url (log only)');
    return null;
  }

  // 2. Being in a tool is not a task.
  const focusedTool = tools.find((t) => event.url && event.url.includes(t.urlPattern));
  if (focusedTool) {
    toolLastFocused.set(focusedTool.toolId, event.ts);
    log(`stop: user is inside tool "${focusedTool.toolId}"`);
    return null;
  }

  // 3. Rules on the latest event.
  let verdict = runRules(event);
  if (verdict) log(`rules matched "${verdict.taskId}"`);

  // 4. LLM fallback, rate-limited.
  if (!verdict) {
    if (event.ts - lastLlmCallAt < LLM_MIN_INTERVAL_MS) {
      log('stop: rules missed, LLM inside 60s rate limit');
      return null;
    }
    setLastLlmCallAt(event.ts);
    const llm = await classifyWithLlm(eventWindow);
    if (!llm) {
      log('stop: rules missed, LLM disabled or failed');
      return null;
    }
    if (llm.taskId === 'unknown') {
      log('stop: LLM answered "unknown"');
      return null;
    }
    if (llm.confidence < LLM_CONFIDENCE_MIN) {
      log(`stop: LLM confidence ${llm.confidence} < ${LLM_CONFIDENCE_MIN}`);
      return null;
    }
    log(`LLM matched "${llm.taskId}" at ${llm.confidence}`);
    verdict = llm;
  }

  // 5. Task must have a tool in the catalog.
  const taskId = verdict.taskId;
  const entry = tools.find((t) => t.taskId === taskId);
  if (!entry) {
    log(`stop: no tool in catalog for task "${taskId}"`);
    return null;
  }

  // 6. Tool recently focused — they're already using it.
  const focusedAt = toolLastFocused.get(entry.toolId);
  if (focusedAt !== undefined && event.ts - focusedAt < TOOL_FOCUSED_GATE_MS) {
    log(`stop: tool "${entry.toolId}" focused ${Math.round((event.ts - focusedAt) / 1000)}s ago`);
    return null;
  }

  // 7. Per-task cooldown, longer after a dismissal.
  const firedAt = lastFiredByTask.get(entry.taskId);
  const cooldownMs =
    lastActionByTask.get(entry.taskId) === 'dismissed' ? COOLDOWN_DISMISSED_MS : COOLDOWN_DEFAULT_MS;
  if (firedAt !== undefined && event.ts - firedAt < cooldownMs) {
    log(
      `stop: "${entry.taskId}" fired ${Math.round((event.ts - firedAt) / 1000)}s ago, cooldown ${cooldownMs / 60_000}min`,
    );
    return null;
  }

  // 8. Build the prompt.
  const slots = extractSlots(entry.taskId, event.title);
  const prompt = fillTemplate(entry.promptTemplate, slots);

  // 9. Fire.
  lastFiredByTask.set(entry.taskId, event.ts);
  log(`FIRE: "${entry.taskId}" -> ${entry.toolName}`);
  return {
    taskId: entry.taskId,
    taskName: entry.taskName,
    toolName: entry.toolName,
    toolUrl: entry.toolUrl,
    prompt,
  };
}
