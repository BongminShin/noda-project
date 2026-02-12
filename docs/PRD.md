# Noda — AI Workflow Orchestration PRD

## Vision
Mobile-first AI workflow orchestration where users assemble a vertical stack of
"expert role" cards to build repeatable, production-quality automations.
Think Apple Shortcuts, but every step is powered by an AI persona with
guardrails, QA rubrics, and structured outputs.

## Problem
1. Mobile automation tools copy desktop node-graph UIs — unusable on a phone.
2. Single-prompt AI apps lack consistency, quality control, and reuse.
3. Teams need repeatable processes (content calendars, sprint planning, SEO
   audits) that maintain a specialist's voice and standards.

## Product Thesis
- **Linearize, don't graph.** Workflows are a vertical list of cards.
- **Implicit linking.** Output of card N feeds card N+1 unless overridden.
- **Branching ≠ spaghetti.** If/Else and Loop are nested indentation
  containers inside the vertical list.
- **Parallel = horizontal swipe.** OSMU (One Source, Multiple Uses) shows a
  result carousel.
- **Run on mobile, build on web (later).**

---

## User Stories

### Roles
| ID | Story | Acceptance |
|----|-------|------------|
| R1 | As a user I can browse a role library and pick a template | Library screen loads ≤ 2 s, 10+ built-in roles |
| R2 | As a user I can create a custom role with persona, goals, constraints, tone, tools | Role saved locally + synced |
| R3 | As a user I can edit the system prompt, do/don't lists, and QA rubric | Changes reflect in next run |
| R4 | As an admin I can publish shared roles to the team library | Published roles visible to all org members |

### Workflows
| ID | Story | Acceptance |
|----|-------|------------|
| W1 | As a user I can create a workflow by adding step cards vertically | Drag-reorder works on mobile |
| W2 | As a user each card shows collapsed (name + intent) and expands to full config | Accordion animation < 300 ms |
| W3 | As a user I can add If/Else branching as nested indented containers | Nested cards render correctly |
| W4 | As a user I can add a Loop card that iterates over an array | Loop executes N times |
| W5 | As a user I can add a Repurpose (parallel) card with channel outputs | Horizontal carousel shows per-channel results |
| W6 | As a user I can insert variable references using {{stepId.field}} chip picker | Variable resolves at runtime |
| W7 | As a user I can edit workflows offline and sync when back online | Local SQLite ↔ server Postgres |

### Runs & Results
| ID | Story | Acceptance |
|----|-------|------------|
| X1 | As a user I can tap "Run" and receive a job_id immediately | ≤ 500 ms response |
| X2 | As a user I see real-time step progress via polling / push | Push notification on completion |
| X3 | As a user I can view step-by-step logs and structured outputs | Logs screen per run |
| X4 | As a user I can save a result as an Artifact and export it | Share sheet / clipboard |

### Quality & Governance
| ID | Story | Acceptance |
|----|-------|------------|
| Q1 | Outputs are validated against the step's output schema | Schema violations flagged |
| Q2 | A "critic step" runs the role's QA rubric on the output | Improvement suggestions surfaced |
| Q3 | Prompt injection defenses enforce role boundaries | Injected prompts rejected |
| Q4 | Telemetry events fire for create/run/fail | Events visible in admin dashboard |

### Security
| ID | Story | Acceptance |
|----|-------|------------|
| S1 | Secrets (API keys) are encrypted at rest | AES-256-GCM |
| S2 | JWT auth with refresh tokens | Token rotation works |
| S3 | RBAC: user vs admin | Admin-only endpoints enforced |
| S4 | Audit log records mutations | Log queryable in admin |

---

## Information Architecture

```
Home (Recent Runs + Quick Actions)
├── Roles (Library → Detail / Editor)
├── Workflows (List → Builder → Step Editor)
├── Runs (History → Run Detail → Step Logs)
├── Artifacts (Saved outputs)
└── Settings (Profile, Secrets, Notifications)
```

## Success Metrics
- Workflow creation < 3 min on mobile
- Run success rate > 95 %
- Offline draft → sync success 100 %
- First meaningful paint < 1.5 s
