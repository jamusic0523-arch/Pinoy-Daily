import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/api";

type RouteContext = {
  params: Promise<{ messageId: string }>;
};

const reactionSchema = z.object({
  emoji: z.enum(["❤️", "😂", "😮", "😢", "😡", "👍", "👎", "🙏", "🔥"]),
});

async function getAccessibleMessage(messageId: string, userId: string) {
  const message = await prisma.message.findFirst({
    where: {
      id: messageId,
      unsentAt: null,
      deletions: {
        none: { userId },
      },
      conversation: {
        members: {
          some: { userId },
        },
      },
    },
    select: {
      id: true,
      conversationId: true,
    },
  });

  if (!message) return null;

  const conversationRequest = await prisma.messageRequest.findUnique({
    where: { conversationId: message.conversationId },
    select: { status: true },
  });

  if (conversationRequest && conversationRequest.status !== "accepted") {
    return null;
  }

  const otherMembers = await prisma.conversationMember.findMany({
    where: {
      conversationId: message.conversationId,
      userId: { not: userId },
    },
    select: { userId: true },
  });

  const blocked = await prisma.userBlock.findFirst({
    where: {
      OR: otherMembers.flatMap((member) => [
        { blockerId: userId, blockedId: member.userId },
        { blockerId: member.userId, blockedId: userId },
      ]),
    },
    select: { id: true },
  });

  if (blocked) return null;

  return message;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const { messageId } = await context.params;
    const body = reactionSchema.parse(await request.json());

    const message = await getAccessibleMessage(messageId, user.id);

    if (!message) {
      return jsonError("Message not found.", 404);
    }

    const reaction = await prisma.messageReaction.upsert({
      where: {
        messageId_userId: {
          messageId,
          userId: user.id,
        },
      },
      create: {
        messageId,
        userId: user.id,
        emoji: body.emoji,
      },
      update: {
        emoji: body.emoji,
      },
      select: {
        id: true,
        messageId: true,
        userId: true,
        emoji: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ reaction });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const { messageId } = await context.params;

    const message = await getAccessibleMessage(messageId, user.id);

    if (!message) {
      return jsonError("Message not found.", 404);
    }

    await prisma.messageReaction.deleteMany({
      where: {
        messageId,
        userId: user.id,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}