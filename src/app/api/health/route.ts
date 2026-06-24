import { NextResponse } from "next/server";
import prisma from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  let database: "connected" | "disconnected" = "disconnected";

  try {
    await prisma.$queryRaw`SELECT 1`;
    database = "connected";
  } catch {
    // App can still be healthy before DATABASE_URL is linked or migrated.
  }

  return NextResponse.json({
    status: database === "connected" ? "ok" : "degraded",
    timestamp: new Date().toISOString(),
    database,
  });
}
