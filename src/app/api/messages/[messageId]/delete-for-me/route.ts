import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/api";

type RouteContext = {
  params: Promise<{ messageId: string }>;
};

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const { messageId } = await context.params;

    const message = await prisma.message.findFirst({
      where: {
        id: messageId,
        unsentAt: null,
        conversation: {
          members: {
            some: { userId: user.id },
          },
        },
      },
      select: {
        id: true,
        conversationId: true,
      },
    });

    if (!message) {
      return jsonError("Message not found.", 404);
    }

    const conversationRequest = await prisma.messageRequest.findUnique({
      where: { conversationId: message.conversationId },
      select: { status: true },
    });

    if (conversationRequest && conversationRequest.status === "declined") {
      return jsonError("Message not found.", 404);
    }

    await prisma.messageDeletion.upsert({
      where: {
        messageId_userId: {
          messageId,
          userId: user.id,
        },
      },
      create: {
        messageId,
        userId: user.id,
      },
      update: {},
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}