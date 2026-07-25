import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';

const SERVER = 'http://localhost:3000';

interface Recommendation {
  taskId: string;
  taskName: string;
  toolName: string;
  toolUrl: string;
  prompt: string;
}

// Open dist/panel.html#preview in a plain browser to check the design
// without the extension or server running.
const PREVIEW_REC: Recommendation | null =
  location.hash === '#preview'
    ? {
        taskId: 'sheet_cleanup',
        taskName: 'Spreadsheet cleanup',
        toolName: 'Claude',
        toolUrl: 'https://claude.ai/new',
        prompt:
          'I\'m cleaning up a spreadsheet called "Q3 Pipeline". I\'ll paste sample rows. Find inconsistencies (dates, casing, duplicates, split columns) and give me the exact formulas or steps to fix each one.',
      }
    : null;

async function copyToClipboard(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Older-Chrome fallback.
    const textarea = document.createElement('textarea');
    textarea.value = text;
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    textarea.remove();
  }
}

function sendFeedback(taskId: string, action: 'accepted' | 'dismissed'): void {
  fetch(`${SERVER}/feedback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ taskId, action }),
  }).catch(() => {
    // Server down — feedback is best-effort.
  });
}

function App() {
  const [rec, setRec] = useState<Recommendation | null>(PREVIEW_REC);
  const [copiedNote, setCopiedNote] = useState('');

  useEffect(() => {
    if (typeof chrome === 'undefined' || !chrome.runtime?.onMessage) return; // static preview
    // Newest recommendation wins; there is no queue.
    const onMessage = (message: { kind?: string; rec?: Recommendation }) => {
      if (message.kind === 'recommendation' && message.rec) {
        setRec(message.rec);
        setCopiedNote('');
      }
    };
    chrome.runtime.onMessage.addListener(onMessage);
    return () => chrome.runtime.onMessage.removeListener(onMessage);
  }, []);

  const accept = async () => {
    if (!rec) return;
    await copyToClipboard(rec.prompt);
    if (typeof chrome !== 'undefined' && chrome.tabs) chrome.tabs.create({ url: rec.toolUrl });
    sendFeedback(rec.taskId, 'accepted');
    setRec(null);
    setCopiedNote(`Prompt copied — paste it into ${rec.toolName}.`);
  };

  const dismiss = () => {
    if (!rec) return;
    sendFeedback(rec.taskId, 'dismissed');
    setRec(null);
    setCopiedNote('');
  };

  return (
    <div aria-live="polite">
      <div className="header">
        <span className={rec ? 'beacon live' : 'beacon'} aria-hidden="true" />
        <span className="wordmark">Cue</span>
      </div>
      {rec ? (
        <div className="card">
          <div className="task">{rec.taskName}</div>
          <h1 className="headline">{rec.toolName} can help</h1>
          <pre className="prompt">{rec.prompt}</pre>
          <div className="actions">
            <button className="use" onClick={accept}>
              Use {rec.toolName}
            </button>
            <button className="later" onClick={dismiss}>
              Not now
            </button>
          </div>
        </div>
      ) : (
        <div className="empty">
          <span className="beacon" aria-hidden="true" />
          <p className="empty-title">{copiedNote || 'Watching your tabs'}</p>
          <p className="empty-sub">
            {copiedNote
              ? 'Cue keeps watching for the next task.'
              : 'When Cue spots a task it can help with, a ready-made prompt appears here.'}
          </p>
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
