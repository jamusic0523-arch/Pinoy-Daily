import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/api";

type RouteContext = {
  params: Promise<{ conversationId: string }>;
};

const settingsSchema = z.object({
  isPinned: z.boolean().optional(),
  isMuted: z.boolean().optional(),
  isArchived: z.boolean().optional(),
}).refine((data) => Object.keys(data).length > 0, {
  message: "At least one setting is required.",
});

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const { conversationId } = await context.params;
    const body = settingsSchema.parse(await request.json());

    const membership = await prisma.conversationMember.findUnique({
      where: {
        conversationId_userId: {
          conversationId,
          userId: user.id,
        },
      },
      select: { id: true },
    });

    if (!membership) {
      return jsonError("Conversation not found.", 404);
    }

    const conversationRequest = await prisma.messageRequest.findUnique({
      where: { conversationId },
      select: { status: true },
    });

    if (conversationRequest && conversationRequest.status !== "accepted") {
      return jsonError("Conversation not found.", 404);
    }

    const updated = await prisma.conversationMember.update({
      where: {
        conversationId_userId: {
          conversationId,
          userId: user.id,
        },
      },
      data: body,
      select: {
        isPinned: true,
        isMuted: true,
        isArchived: true,
      },
    });

    return NextResponse.json({
      ok: true,
      settings: updated,
    });
  } catch (error) {
    return handleApiError(error);
  }
}