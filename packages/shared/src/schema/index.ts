import { z } from 'zod';

// ─── Zod Schemas for validation ───

export const rubricItemSchema = z.object({
  criterion: z.string().min(1),
  weight: z.number().min(0).max(1),
  description: z.string(),
});

export const roleSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1).max(200),
  description: z.string().max(2000).default(''),
  persona: z.string().min(1).max(5000),
  goals: z.array(z.string()).default([]),
  constraints: z.array(z.string()).default([]),
  dos: z.array(z.string()).default([]),
  donts: z.array(z.string()).default([]),
  tone: z.string().max(500).default(''),
  toolsAllowed: z.array(z.string()).default([]),
  qaRubric: z.array(rubricItemSchema).default([]),
  isTemplate: z.boolean().default(false),
});

export const runSettingsSchema = z.object({
  model: z.string().default('gpt-4o'),
  temperature: z.number().min(0).max(2).default(0.7),
  maxTokens: z.number().int().min(1).max(128000).default(4096),
  enableQA: z.boolean().default(true),
});

export const stepSchema: z.ZodType<unknown> = z.lazy(() =>
  z.object({
    id: z.string().uuid().optional(),
    type: z.enum(['standard', 'if_else', 'loop', 'parallel']),
    roleId: z.string().uuid(),
    name: z.string().min(1).max(200),
    instruction: z.string().min(1).max(10000),
    inputBindings: z.record(z.string()).default({}),
    outputSchema: z.record(z.unknown()).nullable().default(null),
    runSettings: runSettingsSchema.default({}),
    order: z.number().int().min(0),
    condition: z.string().optional(),
    children: z.array(stepSchema).optional(),
    elseChildren: z.array(stepSchema).optional(),
    loopOver: z.string().optional(),
    channels: z.array(z.string()).optional(),
  })
);

export const workflowSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1).max(200),
  description: z.string().max(2000).default(''),
  steps: z.array(stepSchema as z.ZodType).min(1),
  isTemplate: z.boolean().default(false),
  tags: z.array(z.string()).default([]),
});

export const runCreateSchema = z.object({
  inputs: z.record(z.unknown()).default({}),
  idempotencyKey: z.string().optional(),
});

export const artifactSchema = z.object({
  runId: z.string().uuid(),
  stepId: z.string().uuid(),
  title: z.string().min(1).max(200),
  content: z.string(),
  format: z.enum(['markdown', 'json', 'html', 'text']).default('markdown'),
});

export const secretSchema = z.object({
  name: z.string().min(1).max(100),
  value: z.string().min(1),
  provider: z.string().min(1).max(50),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(1).max(100),
});

export const syncPushSchema = z.object({
  changes: z.array(
    z.object({
      table: z.string(),
      operation: z.enum(['insert', 'update', 'delete']),
      data: z.record(z.unknown()),
      localTimestamp: z.string().datetime(),
    })
  ),
});

export const telemetrySchema = z.object({
  events: z.array(
    z.object({
      event: z.string().min(1),
      metadata: z.record(z.unknown()).default({}),
    })
  ),
});

// ─── Output Schema Validator ───

/**
 * Validate a step output against its declared outputSchema (JSON-Schema-like).
 * Returns { valid, errors }.
 */
export function validateOutputSchema(
  output: unknown,
  schema: Record<string, unknown> | null
): { valid: boolean; errors: string[] } {
  if (!schema) return { valid: true, errors: [] };

  const errors: string[] = [];

  if (typeof output !== 'object' || output === null) {
    return { valid: false, errors: ['Output must be a JSON object'] };
  }

  const outputObj = output as Record<string, unknown>;
  const properties = schema['properties'] as Record<string, Record<string, unknown>> | undefined;
  const required = (schema['required'] as string[]) || [];

  // Check required fields
  for (const field of required) {
    if (!(field in outputObj)) {
      errors.push(`Missing required field: ${field}`);
    }
  }

  // Check types for declared properties
  if (properties) {
    for (const [key, propSchema] of Object.entries(properties)) {
      if (key in outputObj) {
        const expectedType = propSchema['type'] as string;
        const actualValue = outputObj[key];
        const actualType = Array.isArray(actualValue) ? 'array' : typeof actualValue;

        if (expectedType && actualType !== expectedType) {
          errors.push(`Field "${key}": expected ${expectedType}, got ${actualType}`);
        }
      }
    }
  }

  return { valid: errors.length === 0, errors };
}
