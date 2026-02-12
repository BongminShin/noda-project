# Noda — Architecture

## High-Level Diagram

```
┌─────────────────────────────────────────────────────┐
│                  Mobile (Expo/RN)                    │
│  ┌──────────┐  ┌──────────┐  ┌───────────────────┐  │
│  │ SQLite   │  │ Zustand  │  │ Expo Notifications│  │
│  │ (offline)│  │ (state)  │  │ (push)            │  │
│  └────┬─────┘  └────┬─────┘  └───────────────────┘  │
│       └──────┬───────┘                               │
│              ▼                                       │
│       Sync Engine (queue + conflict resolution)      │
└──────────────┬───────────────────────────────────────┘
               │ HTTPS / WebSocket
               ▼
┌─────────────────────────────────────────────────────┐
│                 API Gateway (Fastify)                │
│  Auth (JWT) │ RBAC │ Rate Limit │ Audit Logger      │
└──────┬──────────────┬──────────────┬────────────────┘
       │              │              │
       ▼              ▼              ▼
┌────────────┐ ┌────────────┐ ┌────────────────┐
│ Postgres   │ │ Redis      │ │ BullMQ Workers │
│ (primary)  │ │ (cache +   │ │ (job execution)│
│            │ │  pub/sub)  │ │                │
└────────────┘ └────────────┘ └───────┬────────┘
                                      │
                              ┌───────▼────────┐
                              │ LLM Gateway    │
                              │ (OpenAI/       │
                              │  Anthropic/    │
                              │  local)        │
                              └────────────────┘
```

## Monorepo Layout

```
noda-project/
├── packages/
│   ├── shared/          # TypeScript types, DSL, validators
│   │   └── src/
│   │       ├── types/   # Role, Workflow, Step, Run, Artifact
│   │       ├── dsl/     # Role Prompt DSL parser/builder
│   │       ├── schema/  # JSON Schema validators
│   │       └── index.ts
│   │
│   ├── server/          # Fastify API + BullMQ workers
│   │   └── src/
│   │       ├── api/     # Route handlers
│   │       ├── auth/    # JWT, RBAC
│   │       ├── db/      # Drizzle ORM, migrations
│   │       ├── queue/   # BullMQ queues + workers
│   │       ├── engine/  # Workflow runner, LLM gateway
│   │       ├── admin/   # Admin dashboard (served static)
│   │       └── index.ts
│   │
│   └── mobile/          # Expo app
│       ├── app/         # Expo Router screens
│       ├── components/  # Card stack, accordion, carousel
│       ├── db/          # SQLite (Drizzle)
│       ├── store/       # Zustand stores
│       ├── sync/        # Offline sync engine
│       └── utils/
│
├── docs/
├── docker-compose.yml
├── package.json          # Workspace root
└── tsconfig.base.json
```

## Key Design Decisions

### 1. Vertical Card Stack (not DAG)
Workflows are `Step[]` — an ordered array. Each step has an implicit
`previousStepId` link. This maps naturally to a `FlatList` on mobile.

### 2. Branching via Nesting
If/Else and Loop steps contain `children: Step[]` (and `elseChildren`).
The mobile UI indents nested cards. The runner recurses into children.

### 3. Implicit Variable Binding
At runtime, `{{prev.output}}` always refers to the previous step's output.
Explicit bindings use `{{stepId.field}}` and are resolved from a run context
map.

### 4. Offline-First Sync
- Local writes go to SQLite immediately (optimistic UI).
- A sync queue table tracks pending changes.
- On connectivity, changes push to the server; server timestamps win
  on conflict (last-write-wins with vector clock tiebreak).

### 5. Job Execution
- Client POST /runs → receives `{ jobId }` synchronously.
- Server enqueues job in BullMQ.
- Worker picks up job, executes steps sequentially (or parallel for
  Repurpose cards), writes step results to DB.
- On completion, fires Expo push notification via `expo-server-sdk`.

### 6. Quality Gate
After each step, the worker optionally runs a "critic" pass:
- Validates output against the step's JSON schema.
- If the role has a QA rubric, runs a second LLM call with the rubric
  as evaluation criteria.
- Stores `qualityScore` and `suggestions` on the step result.

### 7. Security Layers
- JWT access (15 min) + refresh (7 d) tokens.
- Secrets encrypted with AES-256-GCM, key from env.
- Role prompts are sandboxed: tool allowlist enforced server-side.
- User-provided templates are sanitized (no nested `{{` injection).
