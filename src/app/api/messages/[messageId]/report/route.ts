import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/api";

type RouteContext = {
  params: Promise<{ messageId: string }>;
};

const reportSchema = z.object({
  reason: z.enum([
    "spam",
    "harassment",
    "hate_speech",
    "violence",
    "sexual_content",
    "scam",
    "other",
  ]),
  details: z.string().trim().max(2000).optional(),
});

export async function POST(request: Request, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const { messageId } = await context.params;
    const body = reportSchema.parse(await request.json());

    const message = await prisma.message.findFirst({
      where: {
        id: messageId,
        unsentAt: null,
        senderId: { not: user.id },
        deletions: {
          none: { userId: user.id },
        },
        conversation: {
          members: {
            some: { userId: user.id },
          },
        },
      },
      select: {
        id: true,
        senderId: true,
        conversationId: true,
      },
    });

    if (!message) {
      return jsonError("Message not found or cannot be reported.", 404);
    }

    const conversationRequest = await prisma.messageRequest.findUnique({
      where: { conversationId: message.conversationId },
      select: { status: true },
    });

    if (conversationRequest?.status === "declined") {
      return jsonError("Message not found or cannot be reported.", 404);
    }

    const existingReport = await prisma.messageReport.findFirst({
      where: {
        reporterId: user.id,
        messageId: message.id,
      },
      select: { id: true },
    });

    if (existingReport) {
      return jsonError("You have already reported this message.", 409);
    }

    const report = await prisma.messageReport.create({
      data: {
        reporterId: user.id,
        reportedUserId: message.senderId,
        messageId: message.id,
        reason: body.reason,
        details: body.details || null,
      },
      select: {
        id: true,
        reason: true,
        status: true,
        createdAt: true,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        message: "Your report has been submitted.",
        report,
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}