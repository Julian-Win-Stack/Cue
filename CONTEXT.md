# Cue

Watches browsing metadata (tab URLs, titles, focus, idle), infers the work task being done, and recommends a company-owned AI tool with a ready-made prompt.

## Language

**Event**:
A single observation of browsing activity — tab activated, URL/title updated, window focus change, idle transition, or heartbeat.
_Avoid_: ping, signal, activity

**Heartbeat**:
A periodic Event confirming the focused tab is still in front of the user. Only sent while the user is Active.

**Active / Idle**:
Chrome-reported user presence. Idle means no mouse or keyboard input past the threshold; Active means input resumed. Heartbeats stop while Idle.

**Event Window**:
The rolling window of recent Events (last 90 seconds). The only context any detection decision may use — anything older doesn't exist.
_Avoid_: history, session

**Task**:
A kind of work inferred from browsing — one of a small fixed set (email draft, sheet cleanup, prospect research). Being *in* a Tool is not a Task.

**Tool**:
A company-owned AI product suited to one Task, reachable at a URL.

**Catalog**:
The static list mapping each Task to its Tool and prompt template (tools.json).

**Recommendation**:
A suggestion pairing a detected Task with its Tool and a filled prompt, shown in the side panel. The server emits at most one per qualifying Event.
_Avoid_: notification, alert

**Slot**:
A placeholder in a prompt template, filled from the focused tab's title. When it can't be filled, a generic value substitutes — never an empty placeholder.

**LLM Fallback**:
The classifier consulted only when rules can't identify a Task. "Unknown" is a first-class answer, not a failure.
_Avoid_: AI detection, smart mode
