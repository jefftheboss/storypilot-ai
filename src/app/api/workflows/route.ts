import { NextRequest } from "next/server";
import { apiSuccess, apiError, requireAuth, withRateLimit, parseBody } from "@/lib/api-utils";
import prisma from "@/lib/db";
import { createWorkflow, executeWorkflow } from "@/services/workflow/workflow-engine";
import { z } from "zod";

const workflowSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  trigger: z.enum(["TREND_SCORE", "SCHEDULE", "MANUAL", "STORY_APPROVED", "ANALYTICS_THRESHOLD"]),
  conditions: z.array(z.object({
    field: z.string(),
    operator: z.enum(["gt", "lt", "eq", "gte", "lte", "contains"]),
    value: z.union([z.string(), z.number(), z.boolean()]),
  })),
  actions: z.array(z.object({
    type: z.enum(["generate_story", "generate_thumbnail", "generate_voice", "generate_video", "send_review", "schedule", "notify"]),
    params: z.record(z.unknown()),
  })),
});

export async function GET(request: NextRequest) {
  return withRateLimit(request, async () => {
    try {
      const user = await requireAuth();
      const workflows = await prisma.workflow.findMany({
        where: { userId: user.id },
        include: {
          executions: { orderBy: { startedAt: "desc" }, take: 5 },
          _count: { select: { stories: true } },
        },
        orderBy: { updatedAt: "desc" },
      });
      return apiSuccess(workflows);
    } catch (error) {
      return apiError(error);
    }
  });
}

export async function POST(request: NextRequest) {
  return withRateLimit(request, async () => {
    try {
      const user = await requireAuth();
      const body = await parseBody(request, workflowSchema);
      const workflow = await createWorkflow(user.id, body);
      return apiSuccess(workflow, 201);
    } catch (error) {
      return apiError(error);
    }
  });
}

export async function PATCH(request: NextRequest) {
  return withRateLimit(request, async () => {
    try {
      const user = await requireAuth();
      const body = await request.json();

      if (body.action === "execute" && body.workflowId) {
        const execution = await executeWorkflow(body.workflowId, body.triggerData || {});
        return apiSuccess(execution);
      }

      if (body.workflowId) {
        const workflow = await prisma.workflow.update({
          where: { id: body.workflowId, userId: user.id },
          data: {
            isActive: body.isActive,
            name: body.name,
            conditions: body.conditions,
            actions: body.actions,
          },
        });
        return apiSuccess(workflow);
      }

      throw new Error("Invalid request");
    } catch (error) {
      return apiError(error);
    }
  });
}
