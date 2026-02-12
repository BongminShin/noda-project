# Noda — AI Workflow Orchestration

Mobile-first AI workflow orchestration where users assemble a vertical stack of **expert role** cards to build repeatable, production-quality automations.

> Apple Shortcuts meets AI Agents — role-centered, vertical-card-stack workflows that run on your phone.

---

## Architecture

```
Mobile (Expo/RN)  ──HTTPS──►  Fastify API  ──►  BullMQ Workers  ──►  LLM Gateway
     │                            │                    │
  SQLite (offline)           Postgres              Redis (queue)
```

**Monorepo packages:**

| Package | Description |
|---------|-------------|
| `packages/shared` | TypeScript types, Role Prompt DSL, Zod validators |
| `packages/server` | Fastify API, BullMQ job queue, workflow runner, admin dashboard |
| `packages/mobile` | Expo/React Native app with offline-first sync |

## Features

- **Role Library** — 10 built-in expert roles (PM, Architect, DBA, Copywriter, SEO, Teacher, Pastor Assistant, Code Reviewer, Data Analyst, Executive Summarizer) with QA rubrics
- **Vertical Card Stack** — Apple Shortcuts-style linear workflows
- **Branching** — If/Else and Loop as nested indentation containers
- **Parallel Outputs** — Repurpose card produces channel results in a horizontal swipe carousel
- **Variable Picker** — `{{stepId.field}}` chip picker for cross-step data flow
- **Async Execution** — Submit → job_id → poll + push notification on completion
- **Offline-First** — Draft/edit workflows offline via SQLite, sync when online
- **QA Gate** — Output schema validation + critic step with role-defined rubric
- **Security** — JWT auth, RBAC, AES-256-GCM secrets vault, prompt injection defenses
- **Admin Dashboard** — Stats, queue status, audit log at `/admin/`

## Quick Start

### Prerequisites

- Node.js >= 20
- Docker & Docker Compose (for Postgres + Redis)
- Expo CLI (`npm install -g expo-cli`) for mobile

### 1. Clone & Install

```bash
git clone <repo-url> noda-project
cd noda-project
npm install
```

### 2. Start Infrastructure

```bash
# Start Postgres + Redis
docker compose up -d postgres redis
```

### 3. Environment

```bash
cp .env.example .env
# Edit .env — at minimum set JWT_SECRET and optionally OPENAI_API_KEY
```

### 4. Build Shared Types

```bash
npm run build:shared
```

### 5. Run Migrations & Seed

```bash
npm run db:migrate
npm run db:seed
```

This creates:
- **Admin user:** `admin@noda.dev` / `admin123!`
- **Demo user:** `demo@noda.dev` / `demo1234`
- 10 role templates
- 6 workflow templates

### 6. Start Server

```bash
npm run dev:server
# → http://localhost:4000
# → Admin dashboard: http://localhost:4000/admin/
# → Health check: http://localhost:4000/health
```

### 7. Start Mobile App

```bash
npm run dev:mobile
# Scan QR code with Expo Go
```

### Full Docker Deployment

```bash
docker compose up -d
# Server at http://localhost:4000
```

---

## Seed Data

### 10 Role Templates

| # | Role | QA Criteria |
|---|------|-------------|
| 1 | Product Manager | Clarity, Completeness, Prioritization, Feasibility |
| 2 | System Architect | Scalability, Simplicity, Security, Operability |
| 3 | DBA / Data Modeler | Normalization, Performance, Integrity, Migration safety |
| 4 | Copywriter | Clarity, Persuasion, Brand voice, Grammar |
| 5 | SEO Specialist | Keyword relevance, Intent match, Technical SEO, Readability |
| 6 | Teacher / Explainer | Clarity, Accuracy, Engagement, Structure |
| 7 | Pastor Assistant | Scriptural accuracy, Application, Engagement, Sensitivity |
| 8 | Code Reviewer | Bug detection, Security, Constructiveness, Completeness |
| 9 | Data Analyst | Accuracy, Actionability, Clarity, Rigor |
| 10 | Executive Summarizer | Brevity, Completeness, Actionability, Accuracy |

### 6 Workflow Templates

| # | Workflow | Type | Steps |
|---|---------|------|-------|
| 1 | Product Feature Spec Pipeline | Sequential | PRD → Architecture → Schema → Review |
| 2 | Content Repurpose (OSMU) | Parallel | Blog → SEO → 4-channel repurpose carousel |
| 3 | Weekly Sermon Prep | Recurring | Scripture → Outline → Devotional → Bulletin |
| 4 | Sprint Planning Assistant | Loop | Prioritize → Write stories (loop) → Estimate |
| 5 | Data Report Generator | If/Else | Analyze → Anomaly check → Summary |
| 6 | Onboarding KB Builder | Recurring | Topics → Explain → Review → Quick Reference |

---

## API Reference

Full OpenAPI spec: [`docs/openapi.yaml`](docs/openapi.yaml)

### Key Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/v1/auth/register` | Register |
| POST | `/api/v1/auth/login` | Login |
| GET/POST | `/api/v1/roles` | List / Create roles |
| GET/POST | `/api/v1/workflows` | List / Create workflows |
| POST | `/api/v1/workflows/:id/runs` | Start async run → `{ runId }` |
| GET | `/api/v1/runs/:id` | Poll run status + results |
| POST | `/api/v1/runs/:id/cancel` | Cancel run |
| GET/POST | `/api/v1/artifacts` | List / Save artifacts |
| POST | `/api/v1/sync/push` | Push offline changes |
| GET | `/api/v1/sync/pull?since=` | Pull server changes |
| GET | `/api/v1/admin/dashboard` | Admin stats |

---

## Role Prompt DSL

Roles are defined with structured fields that compile to a system prompt:

```typescript
{
  name: "Product Manager",
  persona: "You are a senior PM...",     // → main system prompt
  goals: ["Write clear PRDs", ...],       // → ## Goals section
  constraints: ["Stay in scope", ...],    // → ## Constraints
  dos: ["Use MoSCoW", ...],              // → ## Do
  donts: ["Don't make up data", ...],    // → ## Don't
  tone: "Professional, structured",       // → ## Tone
  toolsAllowed: [],                       // → ## Allowed Tools
  qaRubric: [                             // → post-execution QA
    { criterion: "Clarity", weight: 0.3, description: "..." }
  ]
}
```

Variables in step instructions use `{{stepId.field}}` or `{{prev.output}}` with a chip picker UI.

---

## Project Structure

```
noda-project/
├── docs/
│   ├── PRD.md              # Product requirements
│   ├── ARCHITECTURE.md     # System architecture
│   └── openapi.yaml        # API specification
├── packages/
│   ├── shared/src/
│   │   ├── types/          # TypeScript interfaces
│   │   ├── dsl/            # Variable parser, prompt builder, condition evaluator
│   │   └── schema/         # Zod validators, output schema checker
│   ├── server/src/
│   │   ├── api/routes/     # Auth, Roles, Workflows, Runs, Artifacts, Sync, Admin
│   │   ├── auth/           # JWT, bcrypt, secrets encryption, audit log
│   │   ├── db/             # Drizzle schema, migrations, seed
│   │   ├── engine/         # Workflow runner, LLM gateway
│   │   ├── queue/          # BullMQ queue + worker
│   │   └── admin/public/   # Admin dashboard HTML
│   └── mobile/
│       ├── app/            # Expo Router screens
│       ├── components/     # StepCard, ResultCarousel, VariablePicker, RunStatusBadge
│       ├── db/             # SQLite offline storage
│       ├── store/          # Zustand (auth, roles, workflows, runs)
│       └── sync/           # Background push/pull sync engine
├── docker-compose.yml
├── Dockerfile.server
├── .env.example
└── README.md
```
