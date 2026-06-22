import { NextRequest } from "next/server";
import { handleTikTokCallback } from "@/services/integrations/tiktok";
import { redirect } from "next/navigation";

export async function GET(request: NextRequest) {
  try {
    const code = request.nextUrl.searchParams.get("code");
    const state = request.nextUrl.searchParams.get("state");

    if (!code || !state) {
      return redirect("/dashboard/settings?error=oauth_failed");
    }

    await handleTikTokCallback(code, state);
    return redirect("/dashboard/settings?connected=tiktok");
  } catch (error) {
    return redirect("/dashboard/settings?error=tiktok_connection_failed");
  }
}
