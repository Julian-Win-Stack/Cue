// Slot values used when the title doesn't match the expected pattern —
// the prompt must still read naturally, never show an empty placeholder.
const GENERIC_SLOTS: Record<string, string> = {
  name: 'this prospect',
  sheetName: 'my spreadsheet',
};

export function extractSlots(taskId: string, title: string): Record<string, string> {
  const slots: Record<string, string> = {};

  if (taskId === 'sheet_cleanup') {
    // "Q3 Pipeline - Google Sheets" -> "Q3 Pipeline"
    const match = title.match(/^(.*) - Google Sheets$/);
    if (match && match[1].trim()) slots.sheetName = match[1].trim();
  }

  if (taskId === 'prospect_research') {
    // "(3) Jane Doe - Head of Ops | LinkedIn" -> "Jane Doe"
    const withoutCount = title.replace(/^\(\d+\)\s*/, '');
    const match = withoutCount.match(/^(.*)\| LinkedIn$/);
    if (match) {
      let name = match[1].trim();
      const dash = name.indexOf(' - ');
      if (dash !== -1) name = name.slice(0, dash).trim();
      if (name) slots.name = name;
    }
  }

  return slots;
}

export function fillTemplate(template: string, slots: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (placeholder, key: string) => {
    return slots[key] ?? GENERIC_SLOTS[key] ?? placeholder;
  });
}
