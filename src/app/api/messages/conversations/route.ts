import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/api";

const conversationSchema = z.object({
  recipientId: z.string().trim().min(1).max(191),
});

const participantSelect = {
  id: true,
  name: true,
  username: true,
  avatar: true,
  profilePhotoUrl: true,
  lastActiveAt: true,
};

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const search = new URL(request.url).searchParams.get("q")?.trim();

    if (search && search.length > 100) {
      return jsonError("Search query is too long.", 400);
    }

    const conversations = await prisma.conversation.findMany({
      where: {
        AND: [
          {
            members: {
              some: {
                userId: user.id,
                isArchived: false,
              },
            },
          },
          {
            OR: [
              { request: { is: null } },
              { request: { is: { status: "accepted" } } },
            ],
          },
          ...(search
            ? [{
                members: {
                  some: {
                    userId: { not: user.id },
                    user: {
                      OR: [
                        { name: { contains: search, mode: "insensitive" as const } },
                        { username: { contains: search, mode: "insensitive" as const } },
                      ],
                    },
                  },
                },
              }]
            : []),
        ],
      },
      orderBy: [
        { lastMessageAt: "desc" },
        { updatedAt: "desc" },
      ],
      include: {
        members: {
          where: { userId: { not: user.id } },
          select: {
            user: {
              select: participantSelect,
            },
          },
        },
        messages: {
          where: {
            deletions: {
              none: { userId: user.id },
            },
          },
          orderBy: { createdAt: "desc" },
          take: 1,
          select: {
            id: true,
            content: true,
            type: true,
            senderId: true,
            createdAt: true,
            unsentAt: true,
          },
        },
      },
    });

    return NextResponse.json({ conversations });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Unauthorized", 401);

    const body = conversationSchema.parse(await request.json());

    if (body.recipientId === user.id) {
      return jsonError("You cannot start a conversation with yourself.", 400);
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
        members: {
          where: { userId: recipient.id },
          include: {
            user: {
              select: participantSelect,
            },
          },
        },
        request: {
          select: {
            status: true,
            senderId: true,
            recipientId: true,
          },
        },
      },
    });

    if (existing) {
      if (existing.request?.status === "pending") {
        if (existing.request.senderId === user.id) {
          return jsonError("You already have a pending request.", 409);
        }

        return jsonError("This user has a pending request awaiting your response.", 409);
      }

      if (existing.request?.status === "declined") {
        return jsonError("This message request was declined.", 403);
      }

      await prisma.conversationMember.updateMany({
        where: {
          conversationId: existing.id,
          userId: { in: [user.id, recipient.id] },
        },
        data: { isArchived: false },
      });
      return NextResponse.json({ conversation: existing });
    }

    if (recipient.messagePrivacy !== "everyone") {
      return jsonError("This user is not accepting new conversations.", 403);
    }

    const conversation = await prisma.conversation.upsert({
      where: { pairKey },
      update: {},
      create: {
        pairKey,
        createdById: user.id,
        members: {
          create: [
            { userId: user.id },
            { userId: recipient.id },
          ],
        },
      },
      include: {
        members: {
          where: { userId: recipient.id },
          include: {
            user: {
              select: participantSelect,
            },
          },
        },
      },
    });

    return NextResponse.json({ conversation }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}