# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Cue — a TypeScript project with a React frontend and an Express backend.

> New repo; details below are the intended shape. Update this file as real code, commands, and structure land.

## Stack

- **Frontend:** React + TypeScript
- **Backend:** Express + TypeScript
- **Language:** TypeScript everywhere

## Structure

- `client/` — React app (frontend)
- `server/` — Express app (API/backend)

## Commands

_Fill in as scripts are added (e.g. in each package's `package.json`):_

- Install: `npm install`
- Dev (frontend): _tbd_
- Dev (backend): _tbd_
- Build: _tbd_
- Lint: `npm run lint`
- Test: _tbd_ (single test: _tbd_)

## Conventions

- No `any` — use real types, `unknown` at boundaries, or generics.
- Run `npm run lint` and fix all errors before committing.
