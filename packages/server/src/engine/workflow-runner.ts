import { eq } from 'drizzle-orm';
import { db, schema } from '../db/index.js';
import { callLLM } from './llm-gateway.js';
import { decryptSecret } from '../auth/index.js';
import {
  buildRoleSystemPrompt,
  buildStepUserPrompt,
  buildQARubricPrompt,
  evaluateCondition,
  validateOutputSchema,
  sanitizeTemplate,
} from '@noda/shared';
import type { Step, StepResult, Role, Run } from '@noda/shared';

interface RunContext {
  outputs: Record<string, Record<string, unknown>>;
  stepResults: StepResult[];
  userId: string;
  runId: string;
  cancelled: boolean;
}

/**
 * Execute a complete workflow run.
 */
export async function executeWorkflow(runId: string): Promise<void> {
  // Load run + workflow
  const [run] = await db.select().from(schema.runs).where(eq(schema.runs.id, runId)).limit(1);
  if (!run) throw new Error(`Run ${runId} not found`);

  const [workflow] = await db
    .select()
    .from(schema.workflows)
    .where(eq(schema.workflows.id, run.workflowId))
    .limit(1);
  if (!workflow) throw new Error(`Workflow ${run.workflowId} not found`);

  // Mark as running
  await db
    .update(schema.runs)
    .set({ status: 'running', startedAt: new Date() })
    .where(eq(schema.runs.id, runId));

  const context: RunContext = {
    outputs: { _inputs: run.inputs as Record<string, unknown> },
    stepResults: [],
    userId: run.userId,
    runId,
    cancelled: false,
  };

  try {
    const steps = workflow.steps as unknown as Step[];
    await executeSteps(steps, context);

    await db
      .update(schema.runs)
      .set({
        status: 'completed',
        completedAt: new Date(),
        stepResults: context.stepResults as unknown as Record<string, unknown>[],
      })
      .where(eq(schema.runs.id, runId));

    // Send push notification
    await sendCompletionNotification(run.userId, runId, 'completed');
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    await db
      .update(schema.runs)
      .set({
        status: 'failed',
        completedAt: new Date(),
        error: errorMessage,
        stepResults: context.stepResults as unknown as Record<string, unknown>[],
      })
      .where(eq(schema.runs.id, runId));

    await sendCompletionNotification(run.userId, runId, 'failed');
    throw error;
  }
}

/**
 * Execute an ordered list of steps.
 */
async function executeSteps(steps: Step[], context: RunContext): Promise<void> {
  let previousStepId: string | undefined;

  for (const step of steps) {
    if (context.cancelled) break;

    // Check if run has been cancelled
    const [currentRun] = await db
      .select({ status: schema.runs.status })
      .from(schema.runs)
      .where(eq(schema.runs.id, context.runId))
      .limit(1);
    if (currentRun?.status === 'cancelled') {
      context.cancelled = true;
      break;
    }

    await executeStep(step, context, previousStepId);
    previousStepId = step.id;

    // Update run with intermediate results
    await db
      .update(schema.runs)
      .set({ stepResults: context.stepResults as unknown as Record<string, unknown>[] })
      .where(eq(schema.runs.id, context.runId));
  }
}

/**
 * Execute a single step based on its type.
 */
async function executeStep(
  step: Step,
  context: RunContext,
  previousStepId?: string
): Promise<void> {
  const startTime = Date.now();
  const result: StepResult = {
    stepId: step.id,
    status: 'running',
    output: null,
    qualityScore: null,
    suggestions: [],
    tokensUsed: 0,
    durationMs: 0,
    logs: [],
  };

  context.stepResults.push(result);
  result.logs.push(`Starting step: ${step.name}`);

  try {
    switch (step.type) {
      case 'standard':
        await executeStandardStep(step, context, result, previousStepId);
        break;

      case 'if_else':
        await executeIfElseStep(step, context, result, previousStepId);
        break;

      case 'loop':
        await executeLoopStep(step, context, result, previousStepId);
        break;

      case 'parallel':
        await executeParallelStep(step, context, result, previousStepId);
        break;
    }

    result.status = 'completed';
    result.durationMs = Date.now() - startTime;
    result.logs.push(`Step completed in ${result.durationMs}ms`);
  } catch (error) {
    result.status = 'failed';
    result.durationMs = Date.now() - startTime;
    const msg = error instanceof Error ? error.message : String(error);
    result.logs.push(`Step failed: ${msg}`);
    throw error;
  }
}

/**
 * Standard step: call LLM with role prompt + step instruction.
 */
async function executeStandardStep(
  step: Step,
  context: RunContext,
  result: StepResult,
  previousStepId?: string
): Promise<void> {
  // Load role
  const role = await loadRole(step.roleId);
  if (!role) throw new Error(`Role ${step.roleId} not found`);

  const systemPrompt = buildRoleSystemPrompt(role);
  const userPrompt = sanitizeTemplate(
    buildStepUserPrompt(step, context.outputs, previousStepId)
  );

  result.logs.push(`Calling LLM (${step.runSettings.model})`);

  // Get user's API key if available
  const apiKey = await getUserApiKey(context.userId, step.runSettings.model);

  const llmResponse = await callLLM({
    systemPrompt,
    userPrompt,
    settings: step.runSettings,
    apiKey,
  });

  result.tokensUsed = llmResponse.tokensUsed;

  // Parse output
  let output: Record<string, unknown>;
  try {
    output = JSON.parse(llmResponse.content);
  } catch {
    output = { text: llmResponse.content };
  }

  result.output = output;
  context.outputs[step.id] = output;

  // Validate output schema
  if (step.outputSchema) {
    const validation = validateOutputSchema(output, step.outputSchema);
    if (!validation.valid) {
      result.logs.push(`Schema validation warnings: ${validation.errors.join(', ')}`);
    }
  }

  // QA check
  if (step.runSettings.enableQA && role.qaRubric.length > 0) {
    await runQACheck(role, llmResponse.content, result, step.runSettings, apiKey);
  }
}

/**
 * If/Else step: evaluate condition, execute appropriate branch.
 */
async function executeIfElseStep(
  step: Step,
  context: RunContext,
  result: StepResult,
  previousStepId?: string
): Promise<void> {
  const conditionResult = evaluateCondition(
    step.condition || 'true',
    context.outputs,
    previousStepId
  );

  result.output = { conditionResult, branch: conditionResult ? 'then' : 'else' };
  result.logs.push(`Condition evaluated to: ${conditionResult}`);
  context.outputs[step.id] = result.output;

  if (conditionResult && step.children?.length) {
    result.logs.push('Executing THEN branch');
    await executeSteps(step.children, context);
  } else if (!conditionResult && step.elseChildren?.length) {
    result.logs.push('Executing ELSE branch');
    await executeSteps(step.elseChildren, context);
  } else {
    result.logs.push('No branch to execute');
  }
}

/**
 * Loop step: iterate over an array, executing children for each item.
 */
async function executeLoopStep(
  step: Step,
  context: RunContext,
  result: StepResult,
  previousStepId?: string
): Promise<void> {
  if (!step.loopOver) throw new Error('Loop step missing loopOver binding');
  if (!step.children?.length) throw new Error('Loop step has no children');

  // Resolve the array to loop over
  const loopValue = resolveLoopValue(step.loopOver, context.outputs, previousStepId);
  const items = Array.isArray(loopValue) ? loopValue : [loopValue];

  result.logs.push(`Looping over ${items.length} items`);
  const iterationOutputs: unknown[] = [];

  for (let i = 0; i < items.length; i++) {
    context.outputs[`${step.id}_item`] = { value: items[i], index: i };
    result.logs.push(`Loop iteration ${i + 1}/${items.length}`);
    await executeSteps(step.children, context);
    iterationOutputs.push(context.outputs[`${step.id}_item`]);
  }

  result.output = { iterations: items.length, outputs: iterationOutputs };
  context.outputs[step.id] = result.output;
}

/**
 * Parallel step: execute for each channel concurrently.
 */
async function executeParallelStep(
  step: Step,
  context: RunContext,
  result: StepResult,
  previousStepId?: string
): Promise<void> {
  const channels = step.channels || ['default'];
  if (!channels.length) throw new Error('Parallel step has no channels');

  const role = await loadRole(step.roleId);
  if (!role) throw new Error(`Role ${step.roleId} not found`);

  const apiKey = await getUserApiKey(context.userId, step.runSettings.model);
  const systemPrompt = buildRoleSystemPrompt(role);

  result.logs.push(`Running parallel across ${channels.length} channels`);

  const channelPromises = channels.map(async (channel) => {
    const channelInstruction = `${step.instruction}\n\nChannel/Format: ${channel}`;
    const channelStep = { ...step, instruction: channelInstruction };
    const userPrompt = sanitizeTemplate(
      buildStepUserPrompt(channelStep, context.outputs, previousStepId)
    );

    const llmResponse = await callLLM({
      systemPrompt,
      userPrompt,
      settings: step.runSettings,
      apiKey,
    });

    result.tokensUsed += llmResponse.tokensUsed;

    let output: unknown;
    try {
      output = JSON.parse(llmResponse.content);
    } catch {
      output = { text: llmResponse.content };
    }

    return { channel, output };
  });

  const channelResults = await Promise.all(channelPromises);
  const channelOutputs: Record<string, unknown> = {};
  for (const cr of channelResults) {
    channelOutputs[cr.channel] = cr.output;
  }

  result.output = channelOutputs;
  result.channelOutputs = channelOutputs;
  context.outputs[step.id] = channelOutputs;
}

// ─── Helpers ───

async function loadRole(roleId: string): Promise<Role | null> {
  const [row] = await db.select().from(schema.roles).where(eq(schema.roles.id, roleId)).limit(1);
  if (!row) return null;
  return {
    ...row,
    description: row.description || '',
    tone: row.tone || '',
    createdBy: row.createdBy || null,
    goals: row.goals as string[],
    constraints: row.constraints as string[],
    dos: row.dos as string[],
    donts: row.donts as string[],
    toolsAllowed: row.toolsAllowed as string[],
    qaRubric: row.qaRubric as Role['qaRubric'],
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function getUserApiKey(userId: string, model: string): Promise<string | undefined> {
  // Determine provider from model name
  let provider = 'openai';
  if (model.includes('claude')) provider = 'anthropic';

  const [secret] = await db
    .select()
    .from(schema.userSecrets)
    .where(eq(schema.userSecrets.userId, userId))
    .limit(1);

  if (!secret) return undefined;

  try {
    return decryptSecret(secret.encryptedValue, secret.iv, secret.authTag);
  } catch {
    return undefined;
  }
}

async function runQACheck(
  role: Role,
  output: string,
  result: StepResult,
  settings: { model: string; temperature: number; maxTokens: number; enableQA: boolean },
  apiKey?: string
): Promise<void> {
  try {
    const qaPrompt = buildQARubricPrompt(role, output);
    if (!qaPrompt) return;

    result.logs.push('Running QA rubric check...');

    const qaResponse = await callLLM({
      systemPrompt: 'You are a quality assurance critic. Respond only with valid JSON.',
      userPrompt: qaPrompt,
      settings: { ...settings, temperature: 0.3 },
      apiKey,
    });

    result.tokensUsed += qaResponse.tokensUsed;

    try {
      const qaResult = JSON.parse(qaResponse.content) as {
        score: number;
        suggestions: string[];
      };
      result.qualityScore = qaResult.score;
      result.suggestions = qaResult.suggestions || [];
      result.logs.push(`QA score: ${qaResult.score}/100`);
    } catch {
      result.logs.push('QA response was not valid JSON');
    }
  } catch (error) {
    result.logs.push(`QA check error: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function resolveLoopValue(
  loopOver: string,
  context: Record<string, Record<string, unknown>>,
  previousStepId?: string
): unknown {
  // Handle {{stepId.field}} references
  const match = loopOver.match(/\{\{([a-zA-Z0-9_-]+)\.([a-zA-Z0-9_.]+)\}\}/);
  if (match) {
    const [, stepId, field] = match;
    const resolvedStepId = stepId === 'prev' && previousStepId ? previousStepId : stepId;
    return context[resolvedStepId]?.[field];
  }

  // Try parsing as JSON array
  try {
    return JSON.parse(loopOver);
  } catch {
    return loopOver.split(',').map((s) => s.trim());
  }
}

async function sendCompletionNotification(
  userId: string,
  runId: string,
  status: string
): Promise<void> {
  try {
    const [user] = await db
      .select({ pushToken: schema.users.pushToken })
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .limit(1);

    if (!user?.pushToken) return;

    // Using Expo push notifications
    const { Expo } = await import('expo-server-sdk');
    const expo = new Expo();

    if (!Expo.isExpoPushToken(user.pushToken)) return;

    await expo.sendPushNotificationsAsync([
      {
        to: user.pushToken,
        sound: 'default',
        title: status === 'completed' ? 'Workflow Complete' : 'Workflow Failed',
        body: `Run ${runId.slice(0, 8)}... has ${status}`,
        data: { runId, status },
      },
    ]);
  } catch {
    // Push notification failures are non-critical
  }
}
