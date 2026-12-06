import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/api";

const requestSchema = z.object({
  recipientId: z.string().trim().min(1).max(191),
  content: z.string().trim().min(1).max(5000),
});

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const [incoming, outgoing, blocks] = await Promise.all([
      prisma.messageRequest.findMany({
        where: {
          recipientId: user.id,
          status: "pending",
        },
        orderBy: { createdAt: "desc" },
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
          conversation: {
            select: {
              id: true,
              messages: {
                orderBy: { createdAt: "desc" },
                take: 1,
                select: {
                  id: true,
                  content: true,
                  createdAt: true,
                },
              },
            },
          },
        },
      }),
      prisma.messageRequest.findMany({
        where: {
          senderId: user.id,
          status: "pending",
        },
        orderBy: { createdAt: "desc" },
        include: {
          recipient: {
            select: {
              id: true,
              name: true,
              username: true,
              avatar: true,
              profilePhotoUrl: true,
            },
          },
          conversation: {
            select: {
              id: true,
              messages: {
                orderBy: { createdAt: "desc" },
                take: 1,
                select: {
                  id: true,
                  content: true,
                  createdAt: true,
                },
              },
            },
          },
        },
      }),
      prisma.userBlock.findMany({
        where: {
          OR: [
            { blockerId: user.id },
            { blockedId: user.id },
          ],
        },
        select: {
          blockerId: true,
          blockedId: true,
        },
      }),
    ]);

    const blockedUserIds = new Set(
      blocks.map((block) =>
        block.blockerId === user.id ? block.blockedId : block.blockerId
      )
    );

    const visibleIncoming = incoming.filter(
      (item) => !blockedUserIds.has(item.sender.id)
    );

    const visibleOutgoing = outgoing.filter(
      (item) => !blockedUserIds.has(item.recipient.id)
    );

    return NextResponse.json({
      incoming: visibleIncoming,
      outgoing: visibleOutgoing,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const body = requestSchema.parse(await request.json());

    if (body.recipientId === user.id) {
      return jsonError("You cannot send a request to yourself.", 400);
    }

    const recipient = await prisma.user.findUnique({
      where: { id: body.recipientId },
      select: {
        id: true,
        messagePrivacy: true,
      },
    });

    if (!recipient) {
      return jsonError("User not found.", 404);
    }

    if (recipient.messagePrivacy === "everyone") {
      return jsonError(
        "This user accepts direct messages. Start a regular conversation instead.",
        400
      );
    }

    const blocked = await prisma.userBlock.findFirst({
      where: {
        OR: [
          { blockerId: user.id, blockedId: recipient.id },
          { blockerId: recipient.id, blockedId: user.id },
        ],
      },
      select: { id: true },
    });

    if (blocked) {
      return jsonError("You cannot message this user.", 403);
    }

    const pairKey = [user.id, recipient.id].sort().join(":");

    const existing = await prisma.conversation.findUnique({
      where: { pairKey },
      include: {
        request: {
          select: {
            id: true,
            status: true,
            senderId: true,
            recipientId: true,
          },
        },
      },
    });

    if (existing) {
      if (
        existing.request?.status === "pending" &&
        existing.request.senderId === user.id
      ) {
        return jsonError("You already sent a pending request.", 409);
      }

      if (existing.request?.status === "declined") {
        return jsonError("This message request was previously declined.", 403);
      }

      return jsonError("A conversation with this user already exists.", 409);
    }

    const result = await prisma.$transaction(async (tx) => {
      const conversation = await tx.conversation.create({
        data: {
          pairKey,
          createdById: user.id,
          members: {
            create: [
              { userId: user.id },
              { userId: recipient.id },
            ],
          },
          request: {
            create: {
              senderId: user.id,
              recipientId: recipient.id,
              status: "pending",
            },
          },
        },
        select: {
          id: true,
          request: {
            select: {
              id: true,
              status: true,
              createdAt: true,
            },
          },
        },
      });

      const message = await tx.message.create({
        data: {
          conversationId: conversation.id,
          senderId: user.id,
          content: body.content,
          type: "text",
        },
        select: {
          id: true,
          content: true,
          createdAt: true,
        },
      });

      await tx.conversation.update({
        where: { id: conversation.id },
        data: { lastMessageAt: message.createdAt },
      });

      return {
        conversationId: conversation.id,
        request: conversation.request,
        message,
      };
    });

    return NextResponse.json(
      { ok: true, ...result },
      { status: 201 }
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return jsonError(
        "A conversation or message request with this user already exists.",
        409
      );
    }

    return handleApiError(error);
  }
}

const responseSchema = z.object({
  requestId: z.string().trim().min(1).max(191),
  action: z.enum(["accept", "decline"]),
});

export async function PATCH(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const body = responseSchema.parse(await request.json());

    const messageRequest = await prisma.messageRequest.findUnique({
      where: { id: body.requestId },
      select: {
        id: true,
        senderId: true,
        recipientId: true,
        status: true,
        conversationId: true,
      },
    });

    if (!messageRequest || messageRequest.recipientId !== user.id) {
      return jsonError("Message request not found.", 404);
    }

    if (messageRequest.status !== "pending") {
      return jsonError("This request has already been processed.", 409);
    }

    const status = body.action === "accept" ? "accepted" : "declined";

    const updated = await prisma.$transaction(async (tx) => {
      if (body.action === "accept") {
        const blocked = await tx.userBlock.findFirst({
          where: {
            OR: [
              {
                blockerId: user.id,
                blockedId: messageRequest.senderId,
              },
              {
                blockerId: messageRequest.senderId,
                blockedId: user.id,
              },
            ],
          },
          select: { id: true },
        });

        if (blocked) {
          throw new Error("REQUEST_USER_BLOCKED");
        }
      }

      const result = await tx.messageRequest.updateMany({
        where: {
          id: body.requestId,
          recipientId: user.id,
          status: "pending",
        },
        data: {
          status,
          respondedAt: new Date(),
        },
      });

      if (result.count !== 1) {
        throw new Error("REQUEST_ALREADY_PROCESSED");
      }

      return tx.messageRequest.findUnique({
        where: { id: body.requestId },
        select: {
          id: true,
          status: true,
          respondedAt: true,
          conversationId: true,
        },
      });
    });

    return NextResponse.json({ ok: true, request: updated });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "REQUEST_ALREADY_PROCESSED"
    ) {
      return jsonError("This request has already been processed.", 409);
    }

    if (
      error instanceof Error &&
      error.message === "REQUEST_USER_BLOCKED"
    ) {
      return jsonError("You cannot accept a request from a blocked user.", 403);
    }

    return handleApiError(error);
  }
}