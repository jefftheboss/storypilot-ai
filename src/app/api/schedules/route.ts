import { NextRequest } from "next/server";
import { apiSuccess, apiError, requireAuth, withRateLimit } from "@/lib/api-utils";
import prisma from "@/lib/db";

export async function GET(request: NextRequest) {
  return withRateLimit(request, async () => {
    try {
      const user = await requireAuth();
      const start = request.nextUrl.searchParams.get("start");
      const end = request.nextUrl.searchParams.get("end");

      const where = {
        story: { userId: user.id },
        ...(start && end && {
          scheduledAt: {
            gte: new Date(start),
            lte: new Date(end),
          },
        }),
      };

      const schedules = await prisma.schedule.findMany({
        where,
        include: {
          story: { select: { id: true, title: true, status: true, category: true } },
          channel: { select: { id: true, name: true, platform: true } },
          video: { select: { id: true, url: true, renderStatus: true } },
        },
        orderBy: { scheduledAt: "asc" },
      });

      return apiSuccess(schedules);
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

      if (body.action === "reschedule" && body.scheduleId && body.scheduledAt) {
        const schedule = await prisma.schedule.update({
          where: { id: body.scheduleId },
          data: {
            scheduledAt: new Date(body.scheduledAt),
            status: "PENDING",
          },
        });
        return apiSuccess(schedule);
      }

      if (body.action === "cancel" && body.scheduleId) {
        const schedule = await prisma.schedule.update({
          where: { id: body.scheduleId },
          data: { status: "CANCELLED" },
        });
        return apiSuccess(schedule);
      }

      throw new Error("Invalid action");
    } catch (error) {
      return apiError(error);
    }
  });
}
