export type EventType = 'activated' | 'updated' | 'focus' | 'idle' | 'heartbeat';

export interface CueEvent {
  ts: number;
  url: string;
  title: string;
  type: EventType;
  state?: 'active' | 'idle' | 'locked';
}

export interface Recommendation {
  taskId: string;
  taskName: string;
  toolName: string;
  toolUrl: string;
  prompt: string;
}

export const eventWindow: CueEvent[] = [];
export const lastFiredByTask = new Map<string, number>();
export const lastActionByTask = new Map<string, 'accepted' | 'dismissed'>();
export const toolLastFocused = new Map<string, number>();

export let lastLlmCallAt = 0;
export function setLastLlmCallAt(ts: number): void {
  lastLlmCallAt = ts;
}
