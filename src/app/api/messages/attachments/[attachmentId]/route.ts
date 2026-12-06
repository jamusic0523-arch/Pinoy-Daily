import { NextResponse } from "next/server";
import { get } from "@vercel/blob";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

type RouteContext = {
  params: Promise<{ attachmentId: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { attachmentId } = await context.params;

    const attachment = await prisma.messageAttachment.findUnique({
      where: { id: attachmentId },
      select: {
        blobPath: true,
        contentType: true,
        byteSize: true,
        message: {
          select: {
            id: true,
            senderId: true,
            unsentAt: true,
            conversationId: true,
            deletions: {
              where: { userId: user.id },
              select: { id: true },
            },
          },
        },
      },
    });

    if (!attachment || attachment.message.unsentAt) {
      return NextResponse.json({ error: "Image not found" }, { status: 404 });
    }

    if (attachment.message.deletions.length > 0) {
      return NextResponse.json({ error: "Image not found" }, { status: 404 });
    }

    const conversationId = attachment.message.conversationId;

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
      return NextResponse.json({ error: "Image not found" }, { status: 404 });
    }

    const conversationRequest = await prisma.messageRequest.findUnique({
      where: { conversationId },
      select: { status: true },
    });

    if (conversationRequest && conversationRequest.status !== "accepted") {
      return NextResponse.json({ error: "Image not found" }, { status: 404 });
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
      return NextResponse.json({ error: "Image not found" }, { status: 404 });
    }

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (
      !allowedTypes.includes(attachment.contentType) ||
      attachment.byteSize <= 0 ||
      attachment.byteSize > 4 * 1024 * 1024 ||
      !attachment.blobPath.startsWith(
        `message-attachments/${conversationId}/${attachment.message.senderId}/`
      )
    ) {
      return NextResponse.json({ error: "Image not found" }, { status: 404 });
    }

    const result = await get(attachment.blobPath, {
      access: "private",
      useCache: false,
    });

    if (
      !result ||
      result.statusCode !== 200 ||
      !result.stream ||
      result.blob.contentType !== attachment.contentType
    ) {
      return NextResponse.json({ error: "Image not found" }, { status: 404 });
    }

    return new Response(result.stream, {
      headers: {
        "Content-Type": attachment.contentType,
        "Content-Length": String(attachment.byteSize),
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to load image" },
      { status: 500 }
    );
  }
}