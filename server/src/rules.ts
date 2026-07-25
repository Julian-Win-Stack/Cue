import type { CueEvent } from './state';

export interface RuleVerdict {
  taskId: string;
  confidence: number;
}

// Rules classify the latest event only — the tab in front of the user right now.
export function runRules(latest: CueEvent): RuleVerdict | null {
  if (latest.type === 'idle' || !latest.url) return null;

  const url = latest.url;
  if (url.includes('mail.google.com') && url.includes('compose')) {
    return { taskId: 'email_draft', confidence: 1.0 };
  }
  if (url.includes('docs.google.com/spreadsheets')) {
    return { taskId: 'sheet_cleanup', confidence: 1.0 };
  }
  if (url.includes('linkedin.com/in/')) {
    return { taskId: 'prospect_research', confidence: 1.0 };
  }
  return null;
}
