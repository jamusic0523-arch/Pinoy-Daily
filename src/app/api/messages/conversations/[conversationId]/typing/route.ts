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

    const typingUntil = new Date(Date.now() + 5000);

    await prisma.conversationMember.update({
      where: {
        conversationId_userId: {
          conversationId,
          userId: user.id,
        },
      },
      data: { typingUntil },
    });

    return NextResponse.json({ ok: true, typingUntil });
  } catch (error) {
    return handleApiError(error);
  }
}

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

    const now = new Date();

    const typingMembers = await prisma.conversationMember.findMany({
      where: {
        conversationId,
        userId: { not: user.id },
        typingUntil: { gt: now },
      },
      select: {
        userId: true,
        typingUntil: true,
      },
    });

    return NextResponse.json({
      isTyping: typingMembers.length > 0,
      typingMembers,
    });
  } catch (error) {
    return handleApiError(error);
  }
}