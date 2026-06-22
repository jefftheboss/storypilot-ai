import prisma from "@/lib/db";
import { addJob, QUEUE_NAMES } from "@/lib/queue";
import { logger } from "@/lib/logger";
import { WorkflowCondition, WorkflowAction } from "@/types";
import { WorkflowTrigger } from "@prisma/client";

export interface WorkflowDefinition {
  name: string;
  description?: string;
  trigger: WorkflowTrigger;
  conditions: WorkflowCondition[];
  actions: WorkflowAction[];
}

function evaluateCondition(
  condition: WorkflowCondition,
  data: Record<string, unknown>
): boolean {
  const fieldValue = data[condition.field];
  const targetValue = condition.value;

  switch (condition.operator) {
    case "gt":
      return Number(fieldValue) > Number(targetValue);
    case "lt":
      return Number(fieldValue) < Number(targetValue);
    case "gte":
      return Number(fieldValue) >= Number(targetValue);
    case "lte":
      return Number(fieldValue) <= Number(targetValue);
    case "eq":
      return fieldValue === targetValue;
    case "contains":
      return String(fieldValue).includes(String(targetValue));
    default:
      return false;
  }
}

export async function createWorkflow(
  userId: string,
  definition: WorkflowDefinition
) {
  return prisma.workflow.create({
    data: {
      userId,
      name: definition.name,
      description: definition.description,
      trigger: definition.trigger,
      conditions: definition.conditions as object[],
      actions: definition.actions as object[],
    },
  });
}

export async function executeWorkflow(
  workflowId: string,
  triggerData: Record<string, unknown>
) {
  const workflow = await prisma.workflow.findUnique({
    where: { id: workflowId },
  });

  if (!workflow || !workflow.isActive) {
    logger.warn("Workflow not found or inactive", { workflowId });
    return null;
  }

  const conditions = workflow.conditions as unknown as WorkflowCondition[];
  const allConditionsMet = conditions.every((c) =>
    evaluateCondition(c, triggerData)
  );

  if (!allConditionsMet) {
    logger.info("Workflow conditions not met", { workflowId });
    return null;
  }

  const execution = await prisma.workflowExecution.create({
    data: {
      workflowId,
      status: "RUNNING",
      trigger: triggerData as object,
      steps: [],
    },
  });

  const actions = workflow.actions as unknown as WorkflowAction[];
  const steps: Array<{ action: string; status: string; result?: unknown }> = [];
  const userId = workflow.userId;

  try {
    for (const action of actions) {
      const stepResult = await executeAction(action, userId, triggerData);
      steps.push({
        action: action.type,
        status: "completed",
        result: stepResult,
      });
    }

    await prisma.workflowExecution.update({
      where: { id: execution.id },
      data: {
        status: "COMPLETED",
        steps: steps as object[],
        completedAt: new Date(),
      },
    });

    await prisma.workflow.update({
      where: { id: workflowId },
      data: {
        lastRunAt: new Date(),
        runCount: { increment: 1 },
      },
    });

    return execution;
  } catch (error) {
    await prisma.workflowExecution.update({
      where: { id: execution.id },
      data: {
        status: "FAILED",
        steps: steps as object[],
        error: error instanceof Error ? error.message : "Unknown error",
        completedAt: new Date(),
      },
    });
    throw error;
  }
}

async function executeAction(
  action: WorkflowAction,
  userId: string,
  triggerData: Record<string, unknown>
): Promise<unknown> {
  switch (action.type) {
    case "generate_story":
      return addJob(QUEUE_NAMES.STORY_GENERATION, "generate", {
        userId,
        category: action.params.category as string,
        duration: action.params.duration as string,
        trendKeyword: triggerData.keyword as string,
      });

    case "generate_thumbnail":
      return addJob(QUEUE_NAMES.THUMBNAIL, "generate", {
        userId,
        storyId: triggerData.storyId as string,
      });

    case "generate_voice":
      return addJob(QUEUE_NAMES.VOICE, "generate", {
        userId,
        storyId: triggerData.storyId as string,
        voiceType: action.params.voiceType as string,
      });

    case "generate_video":
      return addJob(QUEUE_NAMES.VIDEO_RENDER, "render", {
        userId,
        storyId: triggerData.storyId as string,
      });

    case "send_review":
      return addJob(QUEUE_NAMES.NOTIFICATION, "review-required", {
        userId,
        storyId: triggerData.storyId as string,
      });

    case "schedule":
      return addJob(QUEUE_NAMES.PUBLISH, "schedule", {
        userId,
        storyId: triggerData.storyId as string,
        channelId: action.params.channelId as string,
        scheduledAt: action.params.scheduledAt as string,
      });

    case "notify":
      return addJob(QUEUE_NAMES.NOTIFICATION, "notify", {
        userId,
        type: action.params.type as string,
        title: action.params.title as string,
        message: action.params.message as string,
      });

    default:
      logger.warn("Unknown workflow action", { type: action.type });
      return null;
  }
}

export async function triggerTrendWorkflows(trend: {
  keyword: string;
  score: number;
}) {
  const workflows = await prisma.workflow.findMany({
    where: { trigger: "TREND_SCORE", isActive: true },
  });

  for (const workflow of workflows) {
    await executeWorkflow(workflow.id, {
      keyword: trend.keyword,
      score: trend.score,
    });
  }
}

export const DEFAULT_WORKFLOWS: WorkflowDefinition[] = [
  {
    name: "High Trend Auto-Generate",
    description: "When trend score > 80, generate story and send for review",
    trigger: "TREND_SCORE",
    conditions: [{ field: "score", operator: "gt", value: 80 }],
    actions: [
      { type: "generate_story", params: { category: "MOTIVATION", duration: "SIXTY_SECONDS" } },
      { type: "send_review", params: {} },
    ],
  },
  {
    name: "Full Production Pipeline",
    description: "Complete content pipeline from story to video review",
    trigger: "MANUAL",
    conditions: [],
    actions: [
      { type: "generate_story", params: { category: "MOTIVATION", duration: "SIXTY_SECONDS" } },
      { type: "generate_thumbnail", params: {} },
      { type: "generate_voice", params: { voiceType: "STORYTELLING" } },
      { type: "generate_video", params: {} },
      { type: "send_review", params: {} },
    ],
  },
];

export async function seedDefaultWorkflows(userId: string) {
  const existing = await prisma.workflow.count({ where: { userId } });
  if (existing > 0) return;

  for (const def of DEFAULT_WORKFLOWS) {
    await createWorkflow(userId, def);
  }
}
