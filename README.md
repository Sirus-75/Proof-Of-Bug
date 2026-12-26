# ProofOfBug

**No merge without proof of understanding.**

ProofOfBug is an adaptive code-review verification platform for Python, JavaScript, and TypeScript. Paste or upload real code and ProofOfBug detects **every fault**, asks you to calibrate mastery **only on the affected topics**, and guides you through indirect Socratic questioning—escalating depth as you demonstrate understanding—before unlocking a targeted fix-choice verification for each fault.

When all faults are mastered, ProofOfBug issues a shareable **Knowledge Receipt** (Markdown or JSON) and immediately clears the ephemeral session record from the server.

## How It Works

1. **Submit Code** — Write/paste code or upload `.py`, `.js`, `.ts`, `.jsx`, `.tsx`, `.mjs`, or `.cjs` files.
2. **Mastery Check** — ProofOfBug scans for all faults and asks you to rate your confidence (1–5) solely on the faulty topics.
3. **Adaptive Inquiry** — No fixed question count. Clear answers escalate review depth (`Foundational` → `Intermediate` → `Advanced`); vague or incorrect answers surface misconceptions and optional live runtime traces.
4. **Code-Choice Verification** — Prove you can pick the safe fix snippet over plausible traps. A wrong pick sends you back into targeted indirect questioning.
5. **Knowledge Receipt & Auto-Cleanup** — Every mastered fault is summarized in a downloadable receipt, and stored session data is deleted from disk or Supabase immediately upon completion (or when leaving the page).

## Architecture

```text
proofofbug/
├── package.json              # Convenience scripts for server & client
├── .gitignore                # Excludes node_modules, dist, .env, server/data/
├── server/                   # Express + TypeScript + Zod + @google/genai API
│   ├── .env.example
│   ├── supabase-schema.sql   # Optional Supabase schema for cloud persistence
│   └── src/
│       ├── types.ts          # Public SessionState + secret internal fault metadata
│       ├── store.ts          # Ephemeral JSON store & optional Supabase REST driver
│       ├── orchestrator.ts   # gemini-3.8-flash analyzer & adaptive reviewer
│       └── index.ts          # API server + single-server static SPA hosting
└── client/                   # React + Vite + TypeScript + Tailwind + CodeMirror 6
```

## Quick Start (Local)

```bash
npm run install:all
cp server/.env.example server/.env
```

Edit `server/.env` to add your `GEMINI_API_KEY` (optional—ProofOfBug also runs with built-in heuristic analysis when omitted).

Start both services in separate terminals:

```bash
# Terminal 1 — API on http://localhost:3001
npm run dev:server

# Terminal 2 — Web app on http://localhost:5173
npm run dev:client
```

## Optional Supabase Storage

By default, active review sessions are stored ephemerally as JSON files under `server/data/sessions/<id>.json` and deleted on completion or cleanup (`DELETE /api/sessions/:id` / `POST /api/sessions/:id/cleanup`).

To use **Supabase** instead:

1. Run [`server/supabase-schema.sql`](server/supabase-schema.sql) in your Supabase SQL Editor.
2. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `server/.env`.
3. Restart the server—`GET /api/health` will report `"storageDriver": "supabase"`.

## Single-Server Production Deploy

Build both the frontend and backend, then start the Express server (which automatically serves `client/dist` and handles SPA routing):

```bash
npm run build
npm run start:server
```

## Environment Variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | *(empty)* | Enables `gemini-3.8-flash` via `@google/genai` |
| `PORT` | `3001` | HTTP server port |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Allowed CORS origins (comma-separated) |
| `SUPABASE_URL` | *(empty)* | Optional Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | *(empty)* | Optional Supabase service role key |
| `SESSION_TTL_MINUTES` | `30` | Automatic cleanup TTL for abandoned sessions |

## API Reference

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | `{ ok, model, storageDriver, aiReady }` |
| `POST` | `/api/sessions/analyze` | Analyze submitted code and detect all faults |
| `POST` | `/api/sessions/:id/mastery` | Submit mastery ratings for faulty topics & begin Fault 1 |
| `POST` | `/api/sessions/:id/message` | Adaptive Socratic questioning turn (or trace `toolResult`) |
| `POST` | `/api/sessions/:id/code-choice` | Verify selected fix snippet (server-side secret check) |
| `POST` | `/api/sessions/:id/hint` | Progressive hint (`concept` → `line` → `clue`) |
| `DELETE` | `/api/sessions/:id` | Delete ephemeral session record immediately |
| `POST` | `/api/sessions/:id/cleanup` | `sendBeacon`-compatible cleanup endpoint |
