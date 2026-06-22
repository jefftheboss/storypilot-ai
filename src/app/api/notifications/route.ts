import { NextRequest } from "next/server";
import { apiSuccess, apiError, requireAuth, withRateLimit, parseBody } from "@/lib/api-utils";
import {
  getNotifications,
  markAsRead,
  markAllAsRead,
  getUnreadCount,
} from "@/services/notifications/notification-service";

export async function GET(request: NextRequest) {
  return withRateLimit(request, async () => {
    try {
      const user = await requireAuth();
      const unreadOnly = request.nextUrl.searchParams.get("unread") === "true";
      const countOnly = request.nextUrl.searchParams.get("count") === "true";

      if (countOnly) {
        const count = await getUnreadCount(user.id);
        return apiSuccess({ count });
      }

      const notifications = await getNotifications(user.id, unreadOnly);
      return apiSuccess(notifications);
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

      if (body.markAllRead) {
        await markAllAsRead(user.id);
        return apiSuccess({ success: true });
      }

      if (body.notificationId) {
        await markAsRead(body.notificationId, user.id);
        return apiSuccess({ success: true });
      }

      throw new Error("Invalid request");
    } catch (error) {
      return apiError(error);
    }
  });
}
