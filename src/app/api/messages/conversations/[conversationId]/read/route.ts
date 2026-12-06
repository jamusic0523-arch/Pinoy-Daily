import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/api";

type RouteContext = {
  params: Promise<{ conversationId: string }>;
};

export async function POST(_request: Request, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const { conversationId } = await context.params;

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

    if (conversationRequest?.status === "declined") {
      return jsonError("Conversation not found.", 404);
    }

    const now = new Date();

    const result = await prisma.$transaction(async (tx) => {
      const unreadMessages = await tx.message.findMany({
        where: {
          conversationId,
          senderId: { not: user.id },
          unsentAt: null,
          deletions: {
            none: { userId: user.id },
          },
          reads: {
            none: { userId: user.id },
          },
        },
        select: { id: true },
      });

      if (unreadMessages.length > 0) {
        await tx.messageDelivery.createMany({
          data: unreadMessages.map((message) => ({
            messageId: message.id,
            userId: user.id,
          })),
          skipDuplicates: true,
        });

        await tx.messageRead.createMany({
          data: unreadMessages.map((message) => ({
            messageId: message.id,
            userId: user.id,
            readAt: now,
          })),
          skipDuplicates: true,
        });
      }

      await tx.conversationMember.update({
        where: {
          conversationId_userId: {
            conversationId,
            userId: user.id,
          },
        },
        data: { lastReadAt: now },
      });

      return { markedAsRead: unreadMessages.length };
    });

    return NextResponse.json({
      ok: true,
      ...result,
      readAt: now,
    });
  } catch (error) {
    return handleApiError(error);
  }
}