const SERVER = 'http://localhost:3000';
const HEARTBEAT_ALARM = 'cue-heartbeat';
const IDLE_THRESHOLD_S = 60;

type EventType = 'activated' | 'updated' | 'focus' | 'idle' | 'heartbeat';

interface Recommendation {
  taskId: string;
  taskName: string;
  toolName: string;
  toolUrl: string;
  prompt: string;
}

// The extension holds no logic and no state: send the event, render what comes back.
async function postEvent(
  type: EventType,
  url: string,
  title: string,
  state?: chrome.idle.IdleState,
): Promise<void> {
  const event = { ts: Date.now(), url, title, type, ...(state ? { state } : {}) };
  try {
    const res = await fetch(`${SERVER}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(event),
    });
    if (!res.ok) return;
    const recommendation = (await res.json()) as Recommendation | null;
    if (recommendation) deliver(recommendation);
  } catch {
    // Server not running — stay silent.
  }
}

function deliver(rec: Recommendation): void {
  chrome.runtime.sendMessage({ kind: 'recommendation', rec }).catch(() => {
    // Panel not open — the notification below still fires.
  });
  chrome.notifications.create({
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title: `${rec.toolName} can help: ${rec.taskName}`,
    message: 'Open the Cue panel for a ready-made prompt.',
  });
}

chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  try {
    const tab = await chrome.tabs.get(tabId);
    void postEvent('activated', tab.url ?? '', tab.title ?? '');
  } catch {
    // Tab already gone.
  }
});

chrome.tabs.onUpdated.addListener((_tabId, changeInfo, tab) => {
  // Only URL/title changes on the focused tab matter (hash changes included —
  // Gmail compose is a hash-only navigation).
  if (!changeInfo.url && !changeInfo.title) return;
  if (!tab.active) return;
  void postEvent('updated', tab.url ?? '', tab.title ?? '');
});

chrome.windows.onFocusChanged.addListener(async (windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    void postEvent('focus', '', '');
    return;
  }
  const [tab] = await chrome.tabs.query({ active: true, windowId });
  void postEvent('focus', tab?.url ?? '', tab?.title ?? '');
});

chrome.idle.setDetectionInterval(IDLE_THRESHOLD_S);
chrome.idle.onStateChanged.addListener((state) => {
  void postEvent('idle', '', '', state);
});

// chrome.alarms instead of setInterval: MV3 service workers sleep, alarms survive.
chrome.alarms.create(HEARTBEAT_ALARM, { periodInMinutes: 0.5 });
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== HEARTBEAT_ALARM) return;
  // The service worker may have restarted since the last idle event, so query
  // idle state fresh instead of trusting module state.
  const state = await chrome.idle.queryState(IDLE_THRESHOLD_S);
  if (state !== 'active') return;
  const win = await chrome.windows.getLastFocused();
  if (!win.focused || win.id === undefined) return;
  const [tab] = await chrome.tabs.query({ active: true, windowId: win.id });
  if (tab) void postEvent('heartbeat', tab.url ?? '', tab.title ?? '');
});

// Clicking the toolbar icon opens the side panel.
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});

// A notification click is a user gesture — best-effort attempt to open the panel.
chrome.notifications.onClicked.addListener(async (notificationId) => {
  chrome.notifications.clear(notificationId);
  const win = await chrome.windows.getLastFocused();
  if (win.id !== undefined) {
    chrome.sidePanel.open({ windowId: win.id }).catch(() => {
      // Chrome refused the gesture — the panel the user opened at demo start still updates.
    });
  }
});
