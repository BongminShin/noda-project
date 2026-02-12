import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  integer,
  real,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// ─── Users ───

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: varchar('email', { length: 255 }).notNull(),
    passwordHash: varchar('password_hash', { length: 255 }).notNull(),
    name: varchar('name', { length: 100 }).notNull(),
    role: varchar('role', { length: 20 }).notNull().default('user'),
    pushToken: text('push_token'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    emailIdx: uniqueIndex('users_email_idx').on(t.email),
  })
);

// ─── Refresh Tokens ───

export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    token: varchar('token', { length: 500 }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    userIdx: index('refresh_tokens_user_idx').on(t.userId),
    tokenIdx: uniqueIndex('refresh_tokens_token_idx').on(t.token),
  })
);

// ─── Roles ───

export const roles = pgTable(
  'roles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: varchar('name', { length: 200 }).notNull(),
    description: text('description').default(''),
    persona: text('persona').notNull(),
    goals: jsonb('goals').notNull().default([]),
    constraints: jsonb('constraints').notNull().default([]),
    dos: jsonb('dos').notNull().default([]),
    donts: jsonb('donts').notNull().default([]),
    tone: varchar('tone', { length: 500 }).default(''),
    toolsAllowed: jsonb('tools_allowed').notNull().default([]),
    qaRubric: jsonb('qa_rubric').notNull().default([]),
    isTemplate: boolean('is_template').notNull().default(false),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    createdByIdx: index('roles_created_by_idx').on(t.createdBy),
    isTemplateIdx: index('roles_is_template_idx').on(t.isTemplate),
  })
);

// ─── Workflows ───

export const workflows = pgTable(
  'workflows',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: varchar('name', { length: 200 }).notNull(),
    description: text('description').default(''),
    steps: jsonb('steps').notNull().default([]),
    createdBy: uuid('created_by').notNull().references(() => users.id, { onDelete: 'cascade' }),
    isTemplate: boolean('is_template').notNull().default(false),
    tags: jsonb('tags').notNull().default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    createdByIdx: index('workflows_created_by_idx').on(t.createdBy),
    isTemplateIdx: index('workflows_is_template_idx').on(t.isTemplate),
  })
);

// ─── Runs ───

export const runs = pgTable(
  'runs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workflowId: uuid('workflow_id').notNull().references(() => workflows.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    status: varchar('status', { length: 20 }).notNull().default('queued'),
    inputs: jsonb('inputs').notNull().default({}),
    stepResults: jsonb('step_results').notNull().default([]),
    idempotencyKey: varchar('idempotency_key', { length: 255 }),
    startedAt: timestamp('started_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    error: text('error'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    workflowIdx: index('runs_workflow_idx').on(t.workflowId),
    userIdx: index('runs_user_idx').on(t.userId),
    statusIdx: index('runs_status_idx').on(t.status),
    idempotencyIdx: uniqueIndex('runs_idempotency_idx').on(t.idempotencyKey),
  })
);

// ─── Artifacts ───

export const artifacts = pgTable(
  'artifacts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    runId: uuid('run_id').notNull().references(() => runs.id, { onDelete: 'cascade' }),
    stepId: uuid('step_id').notNull(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 200 }).notNull(),
    content: text('content').notNull(),
    format: varchar('format', { length: 20 }).notNull().default('markdown'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    runIdx: index('artifacts_run_idx').on(t.runId),
    userIdx: index('artifacts_user_idx').on(t.userId),
  })
);

// ─── User Secrets (encrypted) ───

export const userSecrets = pgTable(
  'user_secrets',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 100 }).notNull(),
    provider: varchar('provider', { length: 50 }).notNull(),
    encryptedValue: text('encrypted_value').notNull(),
    iv: varchar('iv', { length: 32 }).notNull(),
    authTag: varchar('auth_tag', { length: 32 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    userIdx: index('user_secrets_user_idx').on(t.userId),
  })
);

// ─── Audit Log ───

export const auditLog = pgTable(
  'audit_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    action: varchar('action', { length: 100 }).notNull(),
    resource: varchar('resource', { length: 50 }).notNull(),
    resourceId: uuid('resource_id'),
    metadata: jsonb('metadata').default({}),
    timestamp: timestamp('timestamp', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    userIdx: index('audit_log_user_idx').on(t.userId),
    actionIdx: index('audit_log_action_idx').on(t.action),
    timestampIdx: index('audit_log_timestamp_idx').on(t.timestamp),
  })
);

// ─── Telemetry Events ───

export const telemetryEvents = pgTable(
  'telemetry_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    event: varchar('event', { length: 100 }).notNull(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    metadata: jsonb('metadata').default({}),
    timestamp: timestamp('timestamp', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    eventIdx: index('telemetry_event_idx').on(t.event),
    userIdx: index('telemetry_user_idx').on(t.userId),
  })
);

// ─── Sync Queue ───

export const syncQueue = pgTable(
  'sync_queue',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    tableName: varchar('table_name', { length: 50 }).notNull(),
    operation: varchar('operation', { length: 10 }).notNull(),
    data: jsonb('data').notNull(),
    localTimestamp: timestamp('local_timestamp', { withTimezone: true }).notNull(),
    serverTimestamp: timestamp('server_timestamp', { withTimezone: true }).notNull().defaultNow(),
    applied: boolean('applied').notNull().default(false),
  },
  (t) => ({
    userIdx: index('sync_queue_user_idx').on(t.userId),
    appliedIdx: index('sync_queue_applied_idx').on(t.applied),
  })
);
