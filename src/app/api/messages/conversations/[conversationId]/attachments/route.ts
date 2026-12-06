import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { del, put } from "@vercel/blob";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/api";

const MAX_FILE_SIZE = 4 * 1024 * 1024;

type RouteContext = {
  params: Promise<{ conversationId: string }>;
};

function validImageSignature(bytes: Uint8Array, type: string) {
  if (type === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }

  if (type === "image/png") {
    return bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47;
  }

  if (type === "image/webp") {
    return String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  }

  return false;
}

const metadataSchema = z.object({
  content: z.string().trim().max(1000).optional(),
  replyToId: z.string().trim().min(1).max(191).optional(),
});

export async function POST(request: Request, context: RouteContext) {
  let uploadedPath: string | null = null;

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

    if (conversationRequest && conversationRequest.status !== "accepted") {
      return jsonError(
        "You cannot send images until the request is accepted.",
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
      return jsonError(
        "You cannot send images in this conversation.",
        403
      );
    }

    const formData = await request.formData();
    const file = formData.get("photo");

    if (!(file instanceof File)) {
      return jsonError("Please choose an image to upload.", 400);
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return jsonError("Image must be smaller than 4 MB.", 400);
    }

    const allowedTypes: Record<string, string> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
    };

    const extension = allowedTypes[file.type];

    if (!extension) {
      return jsonError("Only JPG, PNG, and WebP images are supported.", 400);
    }

    const bytes = new Uint8Array(await file.arrayBuffer());

    if (!validImageSignature(bytes, file.type)) {
      return jsonError("The selected file is not a valid image.", 400);
    }

    const metadata = metadataSchema.safeParse({
      content: formData.get("content") || undefined,
      replyToId: formData.get("replyToId") || undefined,
    });

    if (!metadata.success) {
      return jsonError(
        metadata.error.issues[0]?.message ?? "Invalid image message details.",
        400
      );
    }

    if (metadata.data.replyToId) {
      const replyTarget = await prisma.message.findFirst({
        where: {
          id: metadata.data.replyToId,
          conversationId,
          unsentAt: null,
        },
        select: { id: true },
      });

      if (!replyTarget) {
        return jsonError(
          "Reply target not found in this conversation.",
          404
        );
      }
    }

    const pathname =
      `message-attachments/${conversationId}/${user.id}/${randomUUID()}.${extension}`;

    const uploaded = await put(pathname, file, {
      access: "private",
      addRandomSuffix: true,
      contentType: file.type,
      maximumSizeInBytes: MAX_FILE_SIZE,
    });

    uploadedPath = uploaded.pathname;

    const message = await prisma.$transaction(async (tx) => {
      const created = await tx.message.create({
        data: {
          conversationId,
          senderId: user.id,
          content: metadata.data.content || null,
          type: "image",
          replyToId: metadata.data.replyToId,
          attachments: {
            create: {
              blobPath: uploaded.pathname,
              contentType: file.type,
              byteSize: file.size,
            },
          },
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
          attachments: {
            select: {
              id: true,
              contentType: true,
              byteSize: true,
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

    uploadedPath = null;

    return NextResponse.json({ message }, { status: 201 });
  } catch (error) {
    if (uploadedPath) {
      try {
        await del(uploadedPath);
      } catch {
        // Best-effort cleanup if the database transaction failed.
      }
    }

    return handleApiError(error);
  }
}