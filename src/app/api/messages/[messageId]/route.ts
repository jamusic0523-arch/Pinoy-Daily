import { NextResponse } from "next/server";
import { del } from "@vercel/blob";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/api";

type RouteContext = {
  params: Promise<{ messageId: string }>;
};

const EDIT_WINDOW_MS = 15 * 60 * 1000;

const editSchema = z.object({
  content: z.string().trim().min(1).max(5000),
});

async function getOwnedMessage(messageId: string, userId: string) {
  const message = await prisma.message.findFirst({
    where: {
      id: messageId,
      senderId: userId,
      unsentAt: null,
      conversation: {
        members: {
          some: { userId },
        },
      },
    },
    select: {
      id: true,
      senderId: true,
      conversationId: true,
      content: true,
      type: true,
      createdAt: true,
      unsentAt: true,
      attachments: {
        select: {
          id: true,
          blobPath: true,
        },
      },
    },
  });

  return message;
}

function isWithinEditWindow(createdAt: Date) {
  return Date.now() - createdAt.getTime() <= EDIT_WINDOW_MS;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const { messageId } = await context.params;
    const body = editSchema.parse(await request.json());

    const message = await getOwnedMessage(messageId, user.id);

    if (!message) {
      return jsonError("Message not found.", 404);
    }

    if (message.type !== "text" || message.attachments.length > 0) {
      return jsonError("Only text messages can be edited.", 400);
    }

    if (!isWithinEditWindow(message.createdAt)) {
      return jsonError("Messages can only be edited within 15 minutes.", 403);
    }

    const updated = await prisma.message.updateMany({
      where: {
        id: messageId,
        senderId: user.id,
        type: "text",
        unsentAt: null,
        createdAt: {
          gte: new Date(Date.now() - EDIT_WINDOW_MS),
        },
      },
      data: {
        content: body.content,
        editedAt: new Date(),
      },
    });

    if (updated.count === 0) {
      return jsonError(
        "Message could not be edited. It may have expired or changed.",
        409
      );
    }

    const result = await prisma.message.findUnique({
      where: { id: messageId },
      select: {
        id: true,
        content: true,
        editedAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({ message: result });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const { messageId } = await context.params;
    const message = await getOwnedMessage(messageId, user.id);

    if (!message) {
      return jsonError("Message not found.", 404);
    }

    if (!isWithinEditWindow(message.createdAt)) {
      return jsonError("Messages can only be unsent within 15 minutes.", 403);
    }

    const attachmentPaths = message.attachments.map(
      (attachment) => attachment.blobPath
    );

    const unsentAt = new Date();

    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.message.updateMany({
        where: {
          id: messageId,
          senderId: user.id,
          unsentAt: null,
          createdAt: {
            gte: new Date(Date.now() - EDIT_WINDOW_MS),
          },
        },
        data: {
          content: null,
          unsentAt,
        },
      });

      if (updated.count === 0) {
        throw new Error("MESSAGE_ALREADY_CHANGED");
      }

      await tx.messageAttachment.deleteMany({
        where: { messageId },
      });

      await tx.messageReaction.deleteMany({
        where: { messageId },
      });

      return { ok: true, unsentAt };
    });

    await Promise.all(
      attachmentPaths.map(async (path) => {
        try {
          await del(path);
        } catch {
          // Best-effort cleanup of private image files.
        }
      })
    );

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof Error && error.message === "MESSAGE_ALREADY_CHANGED") {
      return jsonError("Message could not be unsent. It may have expired or changed.", 409);
    }

    return handleApiError(error);
  }
}