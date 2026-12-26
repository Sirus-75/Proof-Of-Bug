<div align="center">

# 🐛 Proof of Bug

**Don't just fix the bug. Prove you understand it.**

*No merge without proof of understanding.*

[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Node.js](https://img.shields.io/badge/Node.js-Express-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org)
[![Gemini](https://img.shields.io/badge/Gemini-3.8--flash-4285F4?style=flat-square&logo=google&logoColor=white)](https://ai.google.dev)
[![Supabase](https://img.shields.io/badge/Storage-JSON%20%7C%20Supabase-3ECF8E?style=flat-square&logo=supabase&logoColor=white)](https://supabase.com)
[![Status](https://img.shields.io/badge/Status-Active%20Development-C5A059?style=flat-square)]()

---

Proof of Bug is an AI-powered debugging and developer-learning platform that transforms traditional bug fixing into an interactive, reasoning-driven experience.

Instead of blindly accepting AI-generated patches, developers must understand the root cause, reason through adaptive questions, and verify each fix before moving forward.

**Make developers better problem-solvers, not just better prompt writers.**

</div>

---

## 💡 The Problem

AI coding assistants generate fixes in seconds — but developers often copy and ship patches without understanding *why* the code broke. That builds dependency instead of real debugging intuition.

Proof of Bug adds an intelligent verification layer between **finding a bug** and **approving the fix**.

---

## 🚀 How It Works

```mermaid
flowchart LR
    A["1. Submit Code\n(Any Language)"] --> B["2. AI Diagnosis\n(Auto-Detect & Faults)"]
    B --> C["3. Mastery Check\n(Faulty Topics Only)"]
    C --> D["4. Adaptive Inquiry\n(Indirect Socratic Q&A)"]
    D -->|Gap or misconception| E["Trace & Hints\n(Pyodide / JS Worker)"]
    E --> D
    D -->|Concepts proven| F["5. Code Choice\n(Plausible Traps vs Fix)"]
    F -->|Wrong choice| D
    F -->|Verified| G{"More faults?"}
    G -->|Yes| D
    G -->|All mastered| H["6. Knowledge Receipt\n& Auto-Cleanup"]
```

1. **Submit Code** — Write, paste, or upload any source file. The AI **auto-detects the language** (Python, JavaScript, TypeScript, Java, C/C++, C#, Go, Rust, Ruby, PHP, Swift, Kotlin, SQL, Bash, and more).
2. **Bug Diagnosis** — Scans for **every underlying fault** and maps each one to its exact line range.
3. **Mastery Check** — Rates your confidence (`1–5`) **only on the detected faulty topics** — nothing else.
4. **Adaptive Interrogation** — No fixed question count. Depth escalates step-by-step (`Foundational` → `Intermediate` → `Advanced`) as you prove understanding; weak answers trigger targeted follow-ups and live execution traces.
5. **Code-Choice Verification** — Pick the safe fix snippet from plausible wrong alternatives. Answer keys stay strictly server-side; picking a wrong option routes you back into indirect questioning.
6. **Multi-Fault Progression** — Repeats until **every fault** in the submission is mastered.
7. **Knowledge Receipt & Auto-Cleanup** — Downloads a verifiable **Merge Approved** receipt (Markdown/JSON) and immediately deletes ephemeral session data from disk or Supabase.

---

## 🧠 Key Features

| Feature | Description |
| --- | --- |
| **Adaptive Dial** | Dynamically scales question difficulty based on demonstrated understanding. |
| **Socratic Route** | Guides developers through indirect questions instead of revealing turn-one fixes. |
| **Misconception Detector** | Identifies flawed assumptions and gaps in reasoning. |
| **Devil's Advocate Trap** | Challenges weak explanations with counterexamples, edge cases, and plausible wrong snippets. |
| **Evidence Gate** | Requires clear reasoning and runtime evidence before advancing. |
| **Hint Economy** | Progressive tiered hints (`Concept` → `Line` → `Clue`) without giving away the answer. |
| **Auto Language Detection** | Supports flexible multi-language submissions with zero manual selector required. |
| **Collapsible Review Trace** | Optional side drawer exposing the live `Observation → Misconception → Action → Tool` loop. |
| **Knowledge Receipt** | Shareable record of every mastered fault, depth reached, and verification stats. |
| **Ephemeral Storage** | Session data is automatically purged on completion, manual exit, or tab close (`sendBeacon`). |

---

## ✨ Experience Design (3-Act Flow)

| Act | Surface | Aesthetic & Interactive Piece |
| --- | --- | --- |
| **I. Arrival** | Opening Invitation | Dark-academia tactile **Acceptance Letter** with crimson wax seal, mouse-tracking 3D tilt, customizable recipient, hinged unfold, and golden spark burst. |
| **II. Threshold** | Front Landing Page | Serene **Wabi-Sabi** layout featuring the interactive **Particle Agent** bust (`idle`, `review`, `thinking`, `done`). |
| **III. Studio** | Main Review Workspace | **Surrealist** floating glass workspace with live **3D `FrogMascot`** reacting in real time to AI thinking, tracing, error, and approval states. |

---

## ⚙️ Agentic AI Architecture

Proof of Bug separates **reasoning** from **enforcement** — the LLM is the conversational planner, while a deterministic backend controls state transitions and answer secrets.

```mermaid
flowchart TB
    subgraph L1["Layer 1 · AI Orchestrator (@google/genai)"]
        A1["gemini-3.8-flash Structured Decisions"]
        A2["Auto Language Detection & Fault Extraction"]
    end

    subgraph L2["Layer 2 · Deterministic Backend (Node.js + Express)"]
        B1["Adaptive Questioning & Escalation Engine"]
        B2["Server-Side Code-Choice Secret Verification"]
        B3["Ephemeral Store (JSON files | Supabase)"]
    end

    subgraph L3["Layer 3 · Browser Execution & UI (React + Vite)"]
        C1["CodeMirror 6 Highlighted Review Workspace"]
        C2["Pyodide (Python) & Web Worker (JS/TS) Tracers"]
        C3["Particle Agent · 3D FrogMascot · Trace Drawer"]
    end

    L3 <-->|REST + sendBeacon Cleanup| L2
    L2 <-->|Strict Zod JSON Contract| L1
```

---

## 🛠️ Technology Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, Three.js, CodeMirror 6, Lucide Icons
- **In-Browser Runners:** Pyodide (Python) & sandboxed Web Worker (JavaScript/TypeScript) — no Docker required
- **Backend:** Node.js, Express, TypeScript, Zod, `@google/genai` (`gemini-3.8-flash`)
- **Storage:** Ephemeral JSON files (default) or optional **Supabase** (`PostgreSQL` + `RLS`)

<details>
<summary><b>📂 Project Structure</b></summary>

```text
proofofbug/
├── package.json                    # Convenience scripts for server & client
├── .gitignore                      # Excludes node_modules, dist, .env, server/data/
├── server/
│   ├── .env.example
│   ├── supabase-schema.sql         # Optional Supabase table with RLS
│   └── src/
│       ├── types.ts                # Shared domain types & secret server-only metadata
│       ├── store.ts                # Ephemeral JSON store & optional Supabase REST driver
│       ├── orchestrator.ts         # Auto-detect, fault analysis, adaptive Socratic loop
│       └── index.ts                # Express API + single-server SPA hosting
└── client/
    ├── index.html                  # Google Fonts (Cinzel Decorative, Cormorant Garamond, Pinyon Script)
    └── src/
        ├── App.tsx                 # 3-act flow router + live 3D FrogMascot wiring
        ├── hooks/useProofSession.ts
        ├── lib/                    # API client, runners, receipt exporter, types
        └── components/
            ├── EnvelopeIntro.tsx   # Tactile acceptance letter opening
            ├── LandingPage.tsx     # Wabi-Sabi landing page
            ├── IntakeView.tsx      # Code editor & file upload (auto-detect)
            ├── MasteryCheckView.tsx
            ├── CodePanel.tsx
            ├── ReviewChat.tsx
            ├── CodeChoicePanel.tsx
            ├── ReviewTraceDrawer.tsx
            ├── ReceiptView.tsx
            └── ui/                 # ParticleAgent, FrogMascot, LiquidGlassLogoReveal
```

</details>

---

## ⚡ Quick Start (Local)

```bash
npm run install:all
cp server/.env.example server/.env
```

Add your `GEMINI_API_KEY` to `server/.env` *(optional — falls back to built-in heuristic analysis if omitted)*.

Run in two terminals:

```bash
# Terminal 1 — API on http://localhost:3001
npm run dev:server

# Terminal 2 — Web app on http://localhost:5173
npm run dev:client
```

### Single-Server Production Build

```bash
npm run build
npm run start:server
```

Express automatically serves `client/dist` and handles SPA routing on `http://localhost:3001`.

---

## 🗄️ Optional Supabase Setup

1. Run [`server/supabase-schema.sql`](server/supabase-schema.sql) in your **Supabase SQL Editor**.
2. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `server/.env`.
3. Restart the server — `GET /api/health` will report `"storageDriver": "supabase"`.

<details>
<summary><b>🔑 Environment Variables</b></summary>

| Variable | Default | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | *(empty)* | Enables `gemini-3.8-flash` via `@google/genai` |
| `PORT` | `3001` | HTTP server port |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Allowed CORS origins (comma-separated) |
| `SUPABASE_URL` | *(empty)* | Optional Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | *(empty)* | Optional server-side Supabase `service_role` key |
| `SESSION_TTL_MINUTES` | `30` | Automatic cleanup TTL for abandoned sessions |
| `VITE_API_BASE_URL` | *(empty)* | Client env only if frontend & backend are deployed separately |

</details>

<details>
<summary><b>📡 API Reference</b></summary>

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | `{ ok, model, storageDriver, aiReady }` |
| `POST` | `/api/sessions/analyze` | Auto-detect language, inspect code, and extract all faults |
| `POST` | `/api/sessions/:id/mastery` | Submit mastery ratings for faulty topics & begin Fault 1 |
| `POST` | `/api/sessions/:id/message` | Adaptive Socratic questioning turn (or runtime `toolResult`) |
| `POST` | `/api/sessions/:id/code-choice` | Verify selected fix snippet (server-side secret check) |
| `POST` | `/api/sessions/:id/hint` | Progressive hint (`concept` → `line` → `clue`) |
| `DELETE` | `/api/sessions/:id` | Delete ephemeral session record immediately |
| `POST` | `/api/sessions/:id/cleanup` | `sendBeacon`-compatible cleanup endpoint |

</details>

---

## 🎯 Our Vision

We believe the future of AI-assisted programming isn't just about generating code faster.

It's about helping developers understand code deeply, reason independently, and become confident problem-solvers.

**Proof of Bug turns debugging into proof of understanding.**

## 📌 Project Status

🚧 **Active Development**

## 👨‍💻 Contributors

Built with the idea that every bug should teach something.

<div align="center">

**Proof of Bug — Don't just fix it. Prove it.**

</div>
