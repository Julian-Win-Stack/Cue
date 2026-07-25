# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Cue — a Chrome extension (MV3) plus a local Express server. The extension observes tab metadata (URL, title, focus, idle — never page content), the server infers the work task and answers with a recommendation for a company AI tool, rendered in Chrome's side panel. 2-day demo build: working beats complete.

See [CONTEXT.md](CONTEXT.md) for the domain glossary.

## Stack

- **Extension:** Manifest V3, TypeScript, Vite build, React side panel (one component)
- **Server:** Express 4 + TypeScript, run with tsx, port 3000, all state in memory
- **LLM fallback:** Azure OpenAI via raw fetch (no SDK) — config from repo-root `.env`: `AZURE_OPENAI_BASE_URL` (v1 base URL), `AZURE_OPENAI_API_KEY`, `AZURE_OPENAI_MODEL`

## Structure

- `extension/` — manifest.json, `src/background.ts` (event sender), `src/panel.tsx` + `src/panel.html` (side panel UI), builds into `extension/dist/`
- `server/` — `src/index.ts` (routes), `src/pipeline.ts` (decision pipeline + tunables), `src/rules.ts`, `src/llm.ts`, `src/prompts.ts` (slot filling), `src/state.ts`, `tools.json` (task→tool catalog)
- `server/events.jsonl` — append-only event log for session replay (gitignored)

## Commands

- Install: `npm install` (root; npm workspaces)
- Build extension: `npm run build` → load unpacked from `extension/dist` via chrome://extensions
- Run server: `npm run dev` (tsx watch) — loads root `.env` automatically; without Azure vars it runs rules-only
- Lint: `npm run lint`
- Typecheck: `npm run typecheck -w extension` / `-w server`

## Hard constraints

- **Privacy (core product claim):** no `host_permissions`, no content scripts. Manifest permissions stay exactly: `tabs`, `sidePanel`, `notifications`, `idle`, `alarms`. Only tab URL, title, focus, and idle state are collected. If a feature needs page content, stop and ask.
- The extension holds no logic and no state — it sends events and renders responses. All decisions live in `server/src/pipeline.ts`.
- The Azure OpenAI key lives in `.env`/`process.env` server-side only (gitignored), never in the extension.
- No database, no chrome.storage, no auth, no analytics, no session tracking.
- Prompt templates only (in `tools.json`) — never LLM-generated prompts.

## Conventions

- No `any` — use real types, `unknown` at boundaries, or generics.
- Run `npm run lint` and fix all errors before committing.
- Decision tunables (window length, cooldowns, tool gate, LLM rate limit) are named constants at the top of `server/src/pipeline.ts` — demo-day tuning is a one-line edit there.
