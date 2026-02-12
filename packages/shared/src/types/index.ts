// ─── Core Enums ───

export type UserRole = 'user' | 'admin';

export type StepType = 'standard' | 'if_else' | 'loop' | 'parallel';

export type RunStatus = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';

export type StepResultStatus = 'pending' | 'running' | 'completed' | 'failed' | 'skipped';

export type ArtifactFormat = 'markdown' | 'json' | 'html' | 'text';

export type SyncOperation = 'insert' | 'update' | 'delete';

// ─── Role ───

export interface RubricItem {
  criterion: string;
  weight: number;
  description: string;
}

export interface Role {
  id: string;
  name: string;
  description: string;
  persona: string;
  goals: string[];
  constraints: string[];
  dos: string[];
  donts: string[];
  tone: string;
  toolsAllowed: string[];
  qaRubric: RubricItem[];
  isTemplate: boolean;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export type RoleCreate = Omit<Role, 'id' | 'createdAt' | 'updatedAt'>;
export type RoleUpdate = Partial<RoleCreate>;

// ─── Workflow Step ───

export interface RunSettings {
  model: string;
  temperature: number;
  maxTokens: number;
  enableQA: boolean;
}

export const DEFAULT_RUN_SETTINGS: RunSettings = {
  model: 'gpt-4o',
  temperature: 0.7,
  maxTokens: 4096,
  enableQA: true,
};

export interface Step {
  id: string;
  type: StepType;
  roleId: string;
  name: string;
  instruction: string;
  inputBindings: Record<string, string>; // field -> "{{stepId.field}}" or free text
  outputSchema: Record<string, unknown> | null; // JSON Schema
  runSettings: RunSettings;
  order: number;
  // Branching
  condition?: string; // expression for if_else
  children?: Step[]; // nested steps (then-branch or loop body)
  elseChildren?: Step[]; // else-branch
  // Loop
  loopOver?: string; // variable reference for array
  // Parallel
  channels?: string[]; // channel names for parallel/repurpose
}

// ─── Workflow ───

export interface Workflow {
  id: string;
  name: string;
  description: string;
  steps: Step[];
  createdBy: string;
  isTemplate: boolean;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export type WorkflowCreate = Omit<Workflow, 'id' | 'createdAt' | 'updatedAt'>;
export type WorkflowUpdate = Partial<WorkflowCreate>;

// ─── Run ───

export interface StepResult {
  stepId: string;
  status: StepResultStatus;
  output: Record<string, unknown> | null;
  qualityScore: number | null;
  suggestions: string[];
  tokensUsed: number;
  durationMs: number;
  logs: string[];
  channelOutputs?: Record<string, unknown>; // for parallel steps
}

export interface Run {
  id: string;
  workflowId: string;
  userId: string;
  status: RunStatus;
  inputs: Record<string, unknown>;
  stepResults: StepResult[];
  idempotencyKey: string | null;
  startedAt: string | null;
  completedAt: string | null;
  error: string | null;
  createdAt: string;
}

// ─── Artifact ───

export interface Artifact {
  id: string;
  runId: string;
  stepId: string;
  userId: string;
  title: string;
  content: string;
  format: ArtifactFormat;
  createdAt: string;
}

// ─── Secrets ───

export interface UserSecret {
  id: string;
  userId: string;
  name: string;
  provider: string;
  // value is never sent to client
  createdAt: string;
}

// ─── Sync ───

export interface SyncChange {
  table: string;
  operation: SyncOperation;
  data: Record<string, unknown>;
  localTimestamp: string;
}

export interface SyncPushRequest {
  changes: SyncChange[];
}

export interface SyncPushResponse {
  applied: number;
  conflicts: SyncChange[];
}

// ─── Telemetry ───

export interface TelemetryEvent {
  id: string;
  event: string;
  userId: string;
  metadata: Record<string, unknown>;
  timestamp: string;
}

// ─── Auth ───

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  name: string;
}

// ─── API Responses ───

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ApiError {
  error: string;
  message: string;
  statusCode: number;
}

// ─── Admin Dashboard ───

export interface DashboardStats {
  totalUsers: number;
  totalWorkflows: number;
  totalRuns: number;
  recentRuns: Run[];
  failureRate: number;
  avgDurationMs: number;
}

export interface AuditLogEntry {
  id: string;
  userId: string;
  action: string;
  resource: string;
  resourceId: string;
  metadata: Record<string, unknown>;
  timestamp: string;
}
