import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import prisma from "@/lib/db";
import { apiSuccess, apiError, withRateLimit, parseBody } from "@/lib/api-utils";
import { seedDefaultWorkflows } from "@/services/workflow/workflow-engine";
import { z } from "zod";

const registerSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(8),
});

export async function POST(request: NextRequest) {
  return withRateLimit(request, async () => {
    try {
      const body = await parseBody(request, registerSchema);

      const existing = await prisma.user.findUnique({
        where: { email: body.email },
      });

      if (existing) {
        return apiError(new Error("Email already registered"));
      }

      const passwordHash = await bcrypt.hash(body.password, 12);

      const user = await prisma.user.create({
        data: {
          name: body.name,
          email: body.email,
          passwordHash,
          settings: { create: {} },
        },
      });

      await seedDefaultWorkflows(user.id);

      await prisma.auditLog.create({
        data: {
          userId: user.id,
          action: "USER_REGISTER",
          resource: "user",
          resourceId: user.id,
        },
      });

      return apiSuccess({ id: user.id, email: user.email }, 201);
    } catch (error) {
      return apiError(error);
    }
  });
}
