import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/api";

type RouteContext = {
  params: Promise<{ conversationId: string }>;
};

const messageSchema = z.object({
  content: z.string().trim().min(1).max(5000),
  replyToId: z.string().min(1).optional(),
});

export async function GET(_request: Request, context: RouteContext) {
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

    const messages = await prisma.message.findMany({
      where: {
        conversationId,
        deletions: {
          none: { userId: user.id },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        sender: {
          select: {
            id: true,
            name: true,
            username: true,
            avatar: true,
            profilePhotoUrl: true,
          },
        },
        replyTo: {
          select: {
            id: true,
            content: true,
            senderId: true,
            unsentAt: true,
          },
        },
        reactions: {
          select: {
            id: true,
            userId: true,
            emoji: true,
          },
        },
        attachments: {
          select: {
            id: true,
            contentType: true,
            byteSize: true,
          },
        },
        reads: {
          select: {
            userId: true,
            readAt: true,
          },
        },
        deliveries: {
          select: {
            userId: true,
            deliveredAt: true,
          },
        },
      },
    });

    return NextResponse.json({
      messages: messages.reverse(),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const { conversationId } = await context.params;
    const body = messageSchema.parse(await request.json());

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

    if (
      conversationRequest &&
      conversationRequest.status !== "accepted"
    ) {
      return jsonError(
        "You cannot send messages until the request is accepted.",
        403
      );
    }

    const otherMembers = await prisma.conversationMember.findMany({
      where: {
        conversationId,
        userId: { not: user.id },
      },
      select: { userId: true },
    });

    if (otherMembers.length === 0) {
      return jsonError("No recipient found.", 400);
    }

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
      return jsonError("You cannot send messages in this conversation.", 403);
    }

    if (body.replyToId) {
      const replyTarget = await prisma.message.findFirst({
        where: {
          id: body.replyToId,
          conversationId,
        },
        select: { id: true },
      });

      if (!replyTarget) {
        return jsonError("Reply target not found in this conversation.", 404);
      }
    }

    const message = await prisma.$transaction(async (tx) => {
      const created = await tx.message.create({
        data: {
          conversationId,
          senderId: user.id,
          content: body.content,
          type: "text",
          replyToId: body.replyToId,
        },
        include: {
          sender: {
            select: {
              id: true,
              name: true,
              username: true,
              avatar: true,
              profilePhotoUrl: true,
            },
          },
          replyTo: {
            select: {
              id: true,
              content: true,
              senderId: true,
              unsentAt: true,
            },
          },
        },
      });

      await tx.conversation.update({
        where: { id: conversationId },
        data: { lastMessageAt: created.createdAt },
      });


      return created;
    });

    return NextResponse.json({ message }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}