import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/api";

type RouteContext = {
  params: Promise<{ conversationId: string }>;
};

const deliveredSchema = z.object({
  messageIds: z.array(z.string().min(1)).min(1).max(50),
});

export async function POST(request: Request, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const { conversationId } = await context.params;
    const body = deliveredSchema.parse(await request.json());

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

    const otherMembers = await prisma.conversationMember.findMany({
      where: {
        conversationId,
        userId: { not: user.id },
      },
      select: { userId: true },
    });

    const blocked = await prisma.userBlock.findFirst({
      where: {
        OR: otherMembers.flatMap((member) => [
          { blockerId: user.id, blockedId: member.userId },
          { blockerId: member.userId, blockedId: user.id },
        ]),
      },
      select: { id: true },
    });

    if (blocked) {
      return jsonError("Conversation not found.", 404);
    }

    const messages = await prisma.message.findMany({
      where: {
        id: { in: body.messageIds },
        conversationId,
        senderId: { not: user.id },
        unsentAt: null,
        deletions: {
          none: { userId: user.id },
        },
      },
      select: { id: true },
    });

    if (messages.length === 0) {
      return NextResponse.json({ ok: true, markedAsDelivered: 0 });
    }

    const result = await prisma.messageDelivery.createMany({
      data: messages.map((message) => ({
        messageId: message.id,
        userId: user.id,
      })),
      skipDuplicates: true,
    });

    return NextResponse.json({
      ok: true,
      markedAsDelivered: result.count,
    });
  } catch (error) {
    return handleApiError(error);
  }
}