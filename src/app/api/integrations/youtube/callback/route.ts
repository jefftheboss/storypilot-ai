import { NextRequest } from "next/server";
import { apiSuccess, apiError, requireAuth, withRateLimit } from "@/lib/api-utils";
import { handleYouTubeCallback } from "@/services/integrations/youtube";
import { redirect } from "next/navigation";

export async function GET(request: NextRequest) {
  try {
    const code = request.nextUrl.searchParams.get("code");
    const state = request.nextUrl.searchParams.get("state");

    if (!code || !state) {
      return redirect("/dashboard/settings?error=oauth_failed");
    }

    await handleYouTubeCallback(code, state);
    return redirect("/dashboard/settings?connected=youtube");
  } catch (error) {
    return redirect("/dashboard/settings?error=youtube_connection_failed");
  }
}
