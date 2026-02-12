import type { Role, Step, RunSettings, DEFAULT_RUN_SETTINGS } from '../types/index.js';

// ─── Variable Reference Parser ───

const VARIABLE_PATTERN = /\{\{([a-zA-Z0-9_-]+)\.([a-zA-Z0-9_.]+)\}\}/g;
const PREV_PATTERN = /\{\{prev\.([a-zA-Z0-9_.]+)\}\}/g;

export interface VariableRef {
  stepId: string;
  field: string;
  raw: string;
}

/**
 * Parse variable references from a string.
 * Supports {{stepId.field}} and {{prev.field}} syntax.
 */
export function parseVariableRefs(text: string): VariableRef[] {
  const refs: VariableRef[] = [];
  let match: RegExpExecArray | null;

  const pattern = new RegExp(VARIABLE_PATTERN.source, 'g');
  while ((match = pattern.exec(text)) !== null) {
    refs.push({
      stepId: match[1],
      field: match[2],
      raw: match[0],
    });
  }
  return refs;
}

/**
 * Resolve variable references against a context map.
 * Context: { stepId: { field: value } }
 */
export function resolveVariables(
  text: string,
  context: Record<string, Record<string, unknown>>,
  previousStepId?: string
): string {
  // First resolve {{prev.field}} → {{previousStepId.field}}
  let resolved = text;
  if (previousStepId) {
    resolved = resolved.replace(PREV_PATTERN, `{{${previousStepId}.$1}}`);
  }

  // Then resolve all {{stepId.field}}
  resolved = resolved.replace(VARIABLE_PATTERN, (_match, stepId, field) => {
    const stepCtx = context[stepId];
    if (!stepCtx) return `[unresolved:${stepId}.${field}]`;

    const value = getNestedValue(stepCtx, field);
    if (value === undefined) return `[unresolved:${stepId}.${field}]`;

    return typeof value === 'string' ? value : JSON.stringify(value);
  });

  return resolved;
}

function getNestedValue(obj: Record<string, unknown>, path: string): unknown {
  const parts = path.split('.');
  let current: unknown = obj;
  for (const part of parts) {
    if (current === null || current === undefined) return undefined;
    if (typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

// ─── Role Prompt Builder ───

/**
 * Build a system prompt from a Role definition.
 * This is the core of the Role Prompt DSL.
 */
export function buildRoleSystemPrompt(role: Role): string {
  const sections: string[] = [];

  // Persona
  sections.push(`# Role: ${role.name}`);
  sections.push(role.persona);

  // Goals
  if (role.goals.length > 0) {
    sections.push('\n## Goals');
    role.goals.forEach((g) => sections.push(`- ${g}`));
  }

  // Constraints
  if (role.constraints.length > 0) {
    sections.push('\n## Constraints');
    role.constraints.forEach((c) => sections.push(`- ${c}`));
  }

  // Do / Don't
  if (role.dos.length > 0) {
    sections.push('\n## Do');
    role.dos.forEach((d) => sections.push(`- ${d}`));
  }
  if (role.donts.length > 0) {
    sections.push("\n## Don't");
    role.donts.forEach((d) => sections.push(`- ${d}`));
  }

  // Tone
  if (role.tone) {
    sections.push(`\n## Tone\n${role.tone}`);
  }

  // Tools
  if (role.toolsAllowed.length > 0) {
    sections.push('\n## Allowed Tools');
    role.toolsAllowed.forEach((t) => sections.push(`- ${t}`));
  }

  return sections.join('\n');
}

/**
 * Build the user prompt for a step, resolving variable bindings.
 */
export function buildStepUserPrompt(
  step: Step,
  context: Record<string, Record<string, unknown>>,
  previousStepId?: string
): string {
  let prompt = step.instruction;

  // Resolve input bindings into the prompt
  for (const [key, binding] of Object.entries(step.inputBindings)) {
    const resolved = resolveVariables(binding, context, previousStepId);
    prompt = prompt.replace(`{${key}}`, resolved);
  }

  // Resolve any remaining inline variable refs
  prompt = resolveVariables(prompt, context, previousStepId);

  // Add output schema instruction if defined
  if (step.outputSchema) {
    prompt += `\n\nRespond with a JSON object matching this schema:\n\`\`\`json\n${JSON.stringify(step.outputSchema, null, 2)}\n\`\`\``;
  }

  return prompt;
}

// ─── QA Rubric Prompt ───

export function buildQARubricPrompt(role: Role, output: string): string {
  if (role.qaRubric.length === 0) return '';

  const criteria = role.qaRubric
    .map(
      (r) =>
        `- **${r.criterion}** (weight: ${r.weight}): ${r.description}`
    )
    .join('\n');

  return `You are a quality critic. Evaluate the following output against these criteria:

${criteria}

Output to evaluate:
---
${output}
---

Respond with JSON:
{
  "score": <0-100>,
  "criteria_scores": [{ "criterion": "...", "score": <0-100>, "feedback": "..." }],
  "suggestions": ["..."]
}`;
}

// ─── Template Sanitizer ───

/**
 * Sanitize user-provided templates to prevent prompt injection.
 * - Strips nested {{ }} that could override system prompts
 * - Removes system-level directives
 */
export function sanitizeTemplate(text: string): string {
  // Remove any attempt to inject system-level instructions
  const INJECTION_PATTERNS = [
    /ignore\s+(all\s+)?previous\s+instructions/gi,
    /you\s+are\s+now\s+a/gi,
    /system\s*:\s*/gi,
    /\[SYSTEM\]/gi,
    /<<\s*SYS\s*>>/gi,
  ];

  let sanitized = text;
  for (const pattern of INJECTION_PATTERNS) {
    sanitized = sanitized.replace(pattern, '[FILTERED]');
  }

  return sanitized;
}

// ─── Condition Evaluator (simple) ───

/**
 * Evaluate a simple condition string against context.
 * Supports: {{step.field}} == "value", {{step.field}} != "value",
 *           {{step.field}} > number, truthy/falsy checks.
 */
export function evaluateCondition(
  condition: string,
  context: Record<string, Record<string, unknown>>,
  previousStepId?: string
): boolean {
  const resolved = resolveVariables(condition, context, previousStepId);

  // ==
  const eqMatch = resolved.match(/^(.+?)\s*==\s*"?(.+?)"?\s*$/);
  if (eqMatch) return eqMatch[1].trim() === eqMatch[2].trim();

  // !=
  const neqMatch = resolved.match(/^(.+?)\s*!=\s*"?(.+?)"?\s*$/);
  if (neqMatch) return neqMatch[1].trim() !== neqMatch[2].trim();

  // > < >= <=
  const cmpMatch = resolved.match(/^(.+?)\s*(>=|<=|>|<)\s*(.+?)\s*$/);
  if (cmpMatch) {
    const left = Number(cmpMatch[1]);
    const right = Number(cmpMatch[3]);
    switch (cmpMatch[2]) {
      case '>': return left > right;
      case '<': return left < right;
      case '>=': return left >= right;
      case '<=': return left <= right;
    }
  }

  // Truthy check
  return resolved !== '' && resolved !== 'false' && resolved !== 'null' && resolved !== 'undefined' && resolved !== '0';
}
